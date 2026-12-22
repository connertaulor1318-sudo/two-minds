import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Chess } from 'chess.js';
import type { GameArchive } from '../../types/archive';
import type { Side } from '../../types/bot';
import type { MoveRecord } from '../../types/game';
import { buildLogText, logTitle } from '../../logic/gameLog';
import { kingSquare } from '../../logic/chessView';
import { formatEloChange } from '../../logic/elo';
import { BOARD_START_FEN } from '../../logic/engine';
import { getArchive } from '../../state/lastGame';
import { getSettings } from '../../state/settings';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Board } from '../../board/Board';
import { Monogram } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Chip, MoodTag, SideTag } from '../../ui/Controls';
import { EvalBar, EVAL_BAR_SPACE } from '../../ui/EvalBar';
import { Icon } from '../../ui/Icons';
import { copyText } from '../../ui/clipboard';
import {
  DESKTOP_PAGE_MAX,
  desktopContentWidth,
  desktopMessageName,
  desktopMessageText,
  desktopPageStyle,
  useDesktopLayout,
} from '../../design/layout';
import { showToast } from '../../state/toast';
import { ScrollArea } from '../../ui/Scrollbar';

const SOURCE_LABEL: Record<MoveRecord['source'], string> = {
  model: 'model',
  retry: 'model, second try',
  blunder: 'blunder',
  fallback: 'fallback',
  resign: 'resign',
  manual: 'played by hand',
};

interface ReplayPosition {
  fen: string;
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
}

/** Rebuild the exact board after `ply` moves by replaying them from the start. */
function replayPosition(moves: MoveRecord[], ply: number | null): ReplayPosition {
  const chess = new Chess();
  const upto = ply === null ? 0 : Math.min(ply, moves.length);
  for (let index = 0; index < upto; index += 1) {
    const move = moves[index];
    const promotion = move.uci.length > 4 ? move.uci.slice(4, 5) : undefined;
    try {
      chess.move({
        from: move.uci.slice(0, 2),
        to: move.uci.slice(2, 4),
        promotion,
      } as unknown as Parameters<Chess['move']>[0]);
    } catch {
      break;
    }
  }
  const fen = chess.fen();
  const turn = chess.turn() as Side;
  const last = upto > 0 ? moves[upto - 1] : null;
  return {
    fen,
    lastMove: last ? { from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) } : null,
    checkSquare: chess.isCheck() ? kingSquare(fen, turn) : null,
  };
}

export default function LogScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const { width } = useWindowDimensions();
  const [archive, setArchive] = useState<GameArchive | null>(() => getArchive());
  const [selectedPly, setSelectedPly] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [evalOn, setEvalOn] = useState(() => getSettings().showEvalBar);
  const [note, setNote] = useState<string | null>(null);
  const shownGame = useRef<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      const next = getArchive();
      // A different game is in the log now: drop the old move pick and note.
      const nextStart = next ? next.startedAt : null;
      if (nextStart !== shownGame.current) {
        shownGame.current = nextStart;
        setSelectedPly(null);
        setFlipped(false);
        setNote(null);
      }
      setArchive(next);
      setEvalOn(getSettings().showEvalBar);
    }, []),
  );

  const position = useMemo<ReplayPosition>(
    () =>
      archive
        ? replayPosition(archive.moves, selectedPly)
        : { fen: BOARD_START_FEN, lastMove: null, checkSquare: null },
    [archive, selectedPly],
  );

  const boardSize = useMemo(() => {
    const contentWidth = desktopContentWidth(width, wide);
    const page = wide ? Math.min(DESKTOP_PAGE_MAX, Math.max(320, contentWidth - 56)) : contentWidth;
    const usable = wide
      ? Math.max(200, Math.floor(page * 0.46) - S.lg * 2 - (evalOn ? EVAL_BAR_SPACE + 6 : 0))
      : Math.min(width, page) - S.lg * 4 - (evalOn ? EVAL_BAR_SPACE + 6 : 0);
    const raw = Math.min(usable, wide ? 460 : 360);
    return Math.max(200, Math.floor(raw / 8) * 8);
  }, [width, evalOn, wide]);

  const share = async () => {
    if (!archive) return;
    const text = buildLogText(archive);
    if (Platform.OS === 'web') {
      const ok = await copyText(text);
      setNote(ok ? 'The log is on the clipboard.' : 'The log could not be copied in this browser.');
      if (ok) showToast('Log copied to clipboard', 'success', 2000);
      return;
    }
    try {
      await Share.share({ message: text, title: logTitle(archive) });
      setNote(null);
    } catch {
      setNote('The share sheet did not open. The log is still here.');
    }
  };

  const copy = async () => {
    if (!archive) return;
    const ok = await copyText(buildLogText(archive));
    setNote(ok ? 'The log is on the clipboard.' : 'The log could not be copied.');
    if (ok) showToast('Log copied to clipboard', 'success', 2000);
  };

  if (!archive || archive.moves.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Icon name="log" size={28} color={colors.textFaint} />
          </View>
          <Text style={styles.emptyTitle}>No game yet</Text>
          <Text style={styles.emptyText}>
            Play a game, then come back. Every move, both minds’ lines, the mood and where the
            move came from will be here.
          </Text>
          <Button label="Go to the table" onPress={() => router.push('/')} variant="secondary" />
        </View>
      </SafeAreaView>
    );
  }

  const { white, black } = archive.bots;
  const rows: { number: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (let index = 0; index < archive.moves.length; index += 2) {
    rows.push({
      number: Math.floor(index / 2) + 1,
      white: archive.moves[index],
      black: archive.moves[index + 1],
    });
  }

  const selectedMove =
    selectedPly === null ? null : archive.moves.find((move) => move.ply === selectedPly) ?? null;
  const replayLabel = selectedMove
    ? `After move ${Math.ceil(selectedMove.ply / 2)}${selectedMove.side === 'w' ? '' : '…'} · ${selectedMove.san}`
    : 'Start position';
  const conversation = archive.conversation ?? [];

  const detail = (record: MoveRecord | undefined) => {
    if (!record || selectedPly !== record.ply) return null;
    const mind = record.side === 'w' ? white : black;
    const reason = record.reason.trim();
    const sourceLabel = SOURCE_LABEL[record.source];
    const showReason = reason.length > 0 && reason.toLowerCase() !== sourceLabel.toLowerCase();
    return (
      <View style={styles.detail}>
        <View style={styles.detailHead}>
          <SideTag side={record.side} small />
          <Text style={styles.detailName} numberOfLines={1}>
            {mind.persona.name}
          </Text>
          <MoodTag mood={record.moodAfter} small />
        </View>
        {record.say.trim().length > 0 ? (
          <Text style={[styles.detailSay, wide && desktopMessageText]}>“{record.say.trim()}”</Text>
        ) : null}
        {showReason ? <Text style={styles.detailReason}>Reason: {reason}</Text> : null}
        <Text style={styles.detailSource}>
          {sourceLabel} · {record.calls} {record.calls === 1 ? 'call' : 'calls'}
        </Text>
      </View>
    );
  };

  const phaseLabel = (phase: string, san: string | null): string => {
    if (phase === 'opening') return 'opening';
    if (phase === 'closing') return 'after the game';
    if (phase === 'chat') return 'chat';
    if (phase === 'reaction') return 'reaction';
    return san ?? '';
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollArea contentContainerStyle={[styles.content, wide && styles.desktopContent, wide && desktopPageStyle]}>

      <View style={styles.header}>
        <Text style={styles.title}>Game log</Text>
      </View>

        {wide ? (
          <View style={styles.columns}>
            <View style={styles.leftColumn}>
                  <Card>
                    <Text style={styles.resultTitle} numberOfLines={2}>
                      {logTitle(archive)}
                    </Text>
                    <Text style={styles.resultLine}>{archive.result ?? 'Still playing.'}</Text>
                    {archive.tournamentName ? (
                      <Text style={styles.resultMeta}>Tournament: {archive.tournamentName}</Text>
                    ) : null}
                    {archive.elo ? (
                      <>
                        <Text style={styles.resultMeta}>
                          {white.persona.name}: {formatEloChange(archive.elo.whiteBefore, archive.elo.whiteAfter)}
                        </Text>
                        <Text style={styles.resultMeta}>
                          {black.persona.name}: {formatEloChange(archive.elo.blackBefore, archive.elo.blackAfter)}
                        </Text>
                      </>
                    ) : null}
                    <Text style={styles.resultMeta}>
                      {archive.moves.length} {archive.moves.length === 1 ? 'move' : 'moves'} ·{' '}
                      {archive.callCount === 1 ? '1 model call' : `${archive.callCount} model calls`}
                    </Text>
                  </Card>
                  <Card>
                    <SectionTitle>Board replay</SectionTitle>
                    <Text style={styles.replayLabel}>{replayLabel}</Text>
                    <View style={styles.boardWrap}>
                      <View style={styles.boardRow}>
                        {evalOn ? (
                          <EvalBar fen={position.fen} height={boardSize} orientation={flipped ? 'b' : 'w'} />
                        ) : null}
                        <Board
                          fen={position.fen}
                          size={boardSize}
                          lastMove={position.lastMove}
                          checkSquare={position.checkSquare}
                          moves={[]}
                          interactive={false}
                          orientation={flipped ? 'b' : 'w'}
                        />
                      </View>
                    </View>
                    <View style={styles.replayControls}>
                      <Chip
                        label={flipped ? 'Black view' : 'White view'}
                        small
                        active={flipped}
                        onPress={() => setFlipped((value) => !value)}
                      />
                      <Chip
                        label="Start"
                        small
                        active={selectedPly === null}
                        onPress={() => setSelectedPly(null)}
                      />
                      <Chip
                        label="Last move"
                        small
                        onPress={() => setSelectedPly(archive.moves[archive.moves.length - 1]?.ply ?? null)}
                      />
                    </View>
                    <Hint>
                      Tap a move below to see the board at that point. The board is rebuilt from the start
                      with the same rules as the game.
                    </Hint>
                  </Card>
                  <View style={styles.buttonRow}>
                    <Button label="Share as text" icon="share" variant="primary" onPress={() => void share()} style={styles.flex} />
                    <Button label="Copy" icon="copy" onPress={() => void copy()} style={styles.flex} />
                  </View>
                  {note ? <Text style={styles.note}>{note}</Text> : null}
            </View>
            <View style={styles.rightColumn}>
                  <Card>
                    <SectionTitle>Scoresheet</SectionTitle>
                    {rows.map((row) => (
                      <View key={row.number} style={styles.scoreGroup}>
                        <View style={styles.scoreRow}>
                          <Text style={styles.moveNumber}>{row.number}.</Text>
                          {([row.white, row.black] as (MoveRecord | undefined)[]).map((record, index) => (
                            <View key={index} style={styles.scoreCellWrap}>
                              {record ? (
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Move ${row.number} ${
                                    index === 0 ? 'White' : 'Black'
                                  } ${record.san}`}
                                  accessibilityState={{ selected: selectedPly === record.ply }}
                                  onPress={() =>
                                    setSelectedPly((current) => (current === record.ply ? null : record.ply))
                                  }
                                  style={[styles.san, selectedPly === record.ply && styles.sanActive]}
                                >
                                  <Text
                                    numberOfLines={1}
                                    style={[styles.sanText, selectedPly === record.ply && styles.sanActiveText]}
                                  >
                                    {record.san}
                                  </Text>
                                </Pressable>
                              ) : (
                                <Text style={styles.sanEmpty}>—</Text>
                              )}
                            </View>
                          ))}
                        </View>
                        {detail(row.white)}
                        {detail(row.black)}
                      </View>
                    ))}
                  </Card>
                  {conversation.length > 0 ? (
                    <Card>
                      <SectionTitle>Conversation</SectionTitle>
                      {conversation.map((line) => {
                        const mind = line.side === 'w' ? white : black;
                        const tag = phaseLabel(line.phase, line.san);
                        return (
                          <View key={line.id} style={[styles.talkRow, wide && styles.talkRowWide]}>
                            <Monogram avatar={mind.avatar} name={mind.persona.name} size={28} />
                            <View style={[styles.talkBody, wide && styles.talkBodyWide]}>
                              <Text style={[styles.talkName, wide && desktopMessageName]} numberOfLines={1}>
                                {mind.persona.name}
                                {tag ? ` · ${tag}` : ''}
                              </Text>
                              <Text style={[styles.talkText, wide && desktopMessageText]}>“{line.text}”</Text>
                            </View>
                          </View>
                        );
                      })}
                    </Card>
                  ) : archive.postGame ? (
                    <Card>
                      <SectionTitle>After the game</SectionTitle>
                      <View style={[styles.postRow, wide && styles.postRowWide]}>
                        <Monogram avatar={white.avatar} name={white.persona.name} size={32} />
                        <View style={[styles.postBody, wide && styles.postBodyWide]}>
                          <Text style={[styles.postName, wide && desktopMessageName]} numberOfLines={1}>
                            {white.persona.name}
                          </Text>
                          <Text style={[styles.postText, wide && desktopMessageText]}>{archive.postGame.w}</Text>
                        </View>
                      </View>
                      <View style={[styles.postRow, wide && styles.postRowWide]}>
                        <Monogram avatar={black.avatar} name={black.persona.name} size={32} />
                        <View style={[styles.postBody, wide && styles.postBodyWide]}>
                          <Text style={[styles.postName, wide && desktopMessageName]} numberOfLines={1}>
                            {black.persona.name}
                          </Text>
                          <Text style={[styles.postText, wide && desktopMessageText]}>{archive.postGame.b}</Text>
                        </View>
                      </View>
                    </Card>
                  ) : null}
                  <Hint>Tap any move to see its line, its reason and where the move came from.</Hint>
            </View>
          </View>
        ) : (
          <>
        <Card>
          <Text style={styles.resultTitle} numberOfLines={2}>
            {logTitle(archive)}
          </Text>
          <Text style={styles.resultLine}>{archive.result ?? 'Still playing.'}</Text>
          {archive.tournamentName ? (
            <Text style={styles.resultMeta}>Tournament: {archive.tournamentName}</Text>
          ) : null}
          {archive.elo ? (
            <>
              <Text style={styles.resultMeta}>
                {white.persona.name}: {formatEloChange(archive.elo.whiteBefore, archive.elo.whiteAfter)}
              </Text>
              <Text style={styles.resultMeta}>
                {black.persona.name}: {formatEloChange(archive.elo.blackBefore, archive.elo.blackAfter)}
              </Text>
            </>
          ) : null}
          <Text style={styles.resultMeta}>
            {archive.moves.length} {archive.moves.length === 1 ? 'move' : 'moves'} ·{' '}
            {archive.callCount === 1 ? '1 model call' : `${archive.callCount} model calls`}
          </Text>
        </Card>


        <Card>
          <SectionTitle>Board replay</SectionTitle>
          <Text style={styles.replayLabel}>{replayLabel}</Text>
          <View style={styles.boardWrap}>
            <View style={styles.boardRow}>
              {evalOn ? (
                <EvalBar fen={position.fen} height={boardSize} orientation={flipped ? 'b' : 'w'} />
              ) : null}
              <Board
                fen={position.fen}
                size={boardSize}
                lastMove={position.lastMove}
                checkSquare={position.checkSquare}
                moves={[]}
                interactive={false}
                orientation={flipped ? 'b' : 'w'}
              />
            </View>
          </View>
          <View style={styles.replayControls}>
            <Chip
              label={flipped ? 'Black view' : 'White view'}
              small
              active={flipped}
              onPress={() => setFlipped((value) => !value)}
            />
            <Chip
              label="Start"
              small
              active={selectedPly === null}
              onPress={() => setSelectedPly(null)}
            />
            <Chip
              label="Last move"
              small
              onPress={() => setSelectedPly(archive.moves[archive.moves.length - 1]?.ply ?? null)}
            />
          </View>
          <Hint>
            Tap a move below to see the board at that point. The board is rebuilt from the start
            with the same rules as the game.
          </Hint>
        </Card>


        <View style={styles.buttonRow}>
          <Button label="Share as text" icon="share" variant="primary" onPress={() => void share()} style={styles.flex} />
          <Button label="Copy" icon="copy" onPress={() => void copy()} style={styles.flex} />
        </View>
        {note ? <Text style={styles.note}>{note}</Text> : null}


        <Card>
          <SectionTitle>Scoresheet</SectionTitle>
          {rows.map((row) => (
            <View key={row.number} style={styles.scoreGroup}>
              <View style={styles.scoreRow}>
                <Text style={styles.moveNumber}>{row.number}.</Text>
                {([row.white, row.black] as (MoveRecord | undefined)[]).map((record, index) => (
                  <View key={index} style={styles.scoreCellWrap}>
                    {record ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${row.number} ${
                          index === 0 ? 'White' : 'Black'
                        } ${record.san}`}
                        accessibilityState={{ selected: selectedPly === record.ply }}
                        onPress={() =>
                          setSelectedPly((current) => (current === record.ply ? null : record.ply))
                        }
                        style={[styles.san, selectedPly === record.ply && styles.sanActive]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[styles.sanText, selectedPly === record.ply && styles.sanActiveText]}
                        >
                          {record.san}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.sanEmpty}>—</Text>
                    )}
                  </View>
                ))}
              </View>
              {detail(row.white)}
              {detail(row.black)}
            </View>
          ))}
        </Card>


        {conversation.length > 0 ? (
          <Card>
            <SectionTitle>Conversation</SectionTitle>
            {conversation.map((line) => {
              const mind = line.side === 'w' ? white : black;
              const tag = phaseLabel(line.phase, line.san);
              return (
                <View key={line.id} style={styles.talkRow}>
                  <Monogram avatar={mind.avatar} name={mind.persona.name} size={28} />
                  <View style={styles.talkBody}>
                    <Text style={styles.talkName} numberOfLines={1}>
                      {mind.persona.name}
                      {tag ? ` · ${tag}` : ''}
                    </Text>
                    <Text style={styles.talkText}>“{line.text}”</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        ) : archive.postGame ? (
          <Card>
            <SectionTitle>After the game</SectionTitle>
            <View style={styles.postRow}>
              <Monogram avatar={white.avatar} name={white.persona.name} size={32} />
              <View style={styles.postBody}>
                <Text style={styles.postName} numberOfLines={1}>
                  {white.persona.name}
                </Text>
                <Text style={styles.postText}>{archive.postGame.w}</Text>
              </View>
            </View>
            <View style={styles.postRow}>
              <Monogram avatar={black.avatar} name={black.persona.name} size={32} />
              <View style={styles.postBody}>
                <Text style={styles.postName} numberOfLines={1}>
                  {black.persona.name}
                </Text>
                <Text style={styles.postText}>{archive.postGame.b}</Text>
              </View>
            </View>
          </Card>
        ) : null}


        <Hint>Tap any move to see its line, its reason and where the move came from.</Hint>

          </>
        )}
      </ScrollArea>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.huge },
    desktopContent: { paddingHorizontal: 28, paddingTop: S.xl, paddingBottom: S.giant, gap: S.lg },
    columns: { flexDirection: 'row', alignItems: 'flex-start', gap: S.xl },
    leftColumn: { flex: 0.46, gap: S.lg, minWidth: 0 },
    rightColumn: { flex: 0.54, gap: S.lg, minWidth: 0 },
    header: { marginTop: S.sm },
    title: { ...TYPE.display, color: colors.text },
    emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.xxl, gap: S.md },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: { ...TYPE.title, color: colors.text },
    emptyText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
    resultTitle: { ...TYPE.headline, color: colors.text },
    resultLine: { ...TYPE.body, color: colors.accent },
    resultMeta: { ...TYPE.caption, color: colors.textMuted },
    replayLabel: { ...TYPE.label, color: colors.textMuted },
    boardWrap: { alignItems: 'center', paddingVertical: S.xs },
    boardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    replayControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    buttonRow: { flexDirection: 'row', gap: S.sm },
    flex: { flex: 1 },
    note: { ...TYPE.caption, color: colors.accent },
    scoreGroup: { gap: S.sm },
    scoreRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
    moveNumber: { ...TYPE.caption, color: colors.textFaint, width: 30 },
    scoreCellWrap: { flex: 1 },
    san: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: S.sm,
      borderRadius: R.sm,
      backgroundColor: colors.surfaceRaised,
    },
    sanActive: { backgroundColor: colors.accentSoft },
    sanText: { ...TYPE.bodyStrong, color: colors.text },
    sanActiveText: { color: colors.accent },
    sanEmpty: { ...TYPE.body, color: colors.textFaint, paddingVertical: 11, paddingHorizontal: S.sm },
    detail: {
      gap: 6,
      padding: S.md,
      borderRadius: R.md,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.line,
    },
    detailHead: { flexDirection: 'row', alignItems: 'center', gap: S.sm, flexWrap: 'wrap' },
    detailName: { ...TYPE.label, color: colors.text, flexShrink: 1 },
    detailSay: { ...TYPE.body, color: colors.text, fontStyle: 'italic' },
    detailReason: { ...TYPE.caption, color: colors.textMuted, lineHeight: 17 },
    detailSource: { ...TYPE.caption, color: colors.textFaint },
    talkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm, paddingVertical: S.xs },
    talkRowWide: { paddingVertical: S.sm },
    talkBody: { flex: 1, gap: 2 },
    talkBodyWide: { gap: 4 },
    talkName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    talkText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    postRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
    postRowWide: { paddingVertical: S.xs },
    postBody: { flex: 1, gap: 2 },
    postBodyWide: { gap: 4 },
    postName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    postText: { ...TYPE.body, color: colors.text, fontSize: 14 },
  });
