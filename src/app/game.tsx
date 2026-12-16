import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import type { Bot, Mood, Side } from '../types/bot';
import { sideLabel } from '../types/bot';
import type { GameSnapshot } from '../types/game';
import type { BoardMove } from '../logic/boardMoves';
import { Board, type PromotionPiece } from '../board/Board';
import { GameEngine } from '../logic/engine';
import { prepareClient } from '../providers';
import { postGameTalk } from '../logic/postgame';
import { createRng } from '../logic/random';
import { getTableBots, recordTableResult, swapSlots } from '../state/minds';
import { setArchive } from '../state/lastGame';
import { getSettings, updateSettings } from '../state/settings';
import { useColors, useStyles } from '../state/theme';
import { HIT, R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, MoodTag, SideTag } from '../ui/Controls';
import { Dialog, Sheet } from '../ui/Overlay';
import { Icon } from '../ui/Icons';
import { ThinkingDots } from '../ui/Thinking';

const SPEEDS = [
  { label: 'Slow', ms: 1800 },
  { label: 'Normal', ms: 900 },
  { label: 'Fast', ms: 400 },
];

type LoopMode = 'auto' | 'step';
type SheetName = 'menu' | 'moves' | 'talk';

function SidePanel({
  side,
  bot,
  mood,
  active,
  thinking,
  materialDiff,
}: {
  side: Side;
  bot: Bot;
  mood: Mood;
  active: boolean;
  thinking: boolean;
  materialDiff: number;
}) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  return (
    <View style={[styles.panel, active && { borderColor: colors.accent, backgroundColor: colors.surfaceRaised }]}>
      <Monogram avatar={bot.avatar} name={bot.persona.name} size={38} />
      <View style={styles.panelBody}>
        <Text style={styles.panelName} numberOfLines={1}>
          {bot.persona.name}
        </Text>
        <View style={styles.panelMeta}>
          <SideTag side={side} small />
          <MoodTag mood={mood} small />
          {materialDiff !== 0 ? (
            <Text style={[styles.material, materialDiff > 0 && { color: colors.success }]}>
              {materialDiff > 0 ? `+${materialDiff}` : `${materialDiff}`}
            </Text>
          ) : null}
        </View>
      </View>
      <ThinkingDots active={thinking} color={colors.accent} />
    </View>
  );
}

export default function GameScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const [bots, setBots] = useState(() => getTableBots());

  useFocusEffect(
    useCallback(() => {
      setBots(getTableBots());
    }, []),
  );

  if (!bots) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>The table is not set</Text>
          <Text style={styles.missingText}>Put a mind on White and on Black first.</Text>
          <Button label="Create the minds" variant="primary" onPress={() => router.replace('/onboarding')} />
        </View>
      </SafeAreaView>
    );
  }

  return <GameTable key={`${bots.white.id}-${bots.black.id}`} initialBots={bots} />;
}

function GameTable({ initialBots }: { initialBots: { white: Bot; black: Bot } }) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const rngRef = useRef(createRng(Date.now() % 1000000007));
  const startedAtRef = useRef(Date.now());
  const busyRef = useRef(false);
  const recordedRef = useRef(false);

  const [engine, setEngine] = useState(
    () => new GameEngine(initialBots, { speedMs: getSettings().speedMs, rng: rngRef.current }),
  );
  const [snap, setSnap] = useState<GameSnapshot>(() => engine.snapshot());
  const [mode, setMode] = useState<LoopMode>('auto');
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [problem, setProblem] = useState<{ side: Side; message: string } | null>(null);
  const [postGame, setPostGame] = useState<{ w: string; b: string } | null>(null);
  const [cap, setCap] = useState(() => getSettings().costCap);
  const [capHit, setCapHit] = useState(false);
  const [capBypass, setCapBypass] = useState(false);
  const [capDismissed, setCapDismissed] = useState(false);
  const [leftResult, setLeftResult] = useState(false);

  // The problem card sits under the talk bar, so the board gives up some height for it.
  const boardSize = useMemo(() => {
    const raw = Math.min(width - S.md * 2, height * (problem ? 0.32 : 0.46), 440);
    return Math.max(200, Math.floor(raw / 8) * 8);
  }, [width, height, problem]);

  useFocusEffect(
    useCallback(() => {
      const settings = getSettings();
      setCap(settings.costCap);
      engine.setSpeed(settings.speedMs);
      setSnap(engine.snapshot());
    }, [engine]),
  );

  const boardMoves = useMemo<BoardMove[]>(
    () =>
      snap.legal.map((move) => ({
        from: move.uci.slice(0, 2),
        to: move.uci.slice(2, 4),
        promotion: move.promotion,
        capture: move.capture,
      })),
    [snap.legal],
  );

  /** One ply: one model call, one legal move. */
  const playOne = useCallback(async () => {
    if (busyRef.current) return;
    if (cap > 0 && !capBypass && engine.snapshot().callCount >= cap) {
      engine.pause();
      setMode('step');
      setCapHit(true);
      setSnap(engine.snapshot());
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const side = engine.snapshot().turn;
      const bot = engine.botFor(side);
      const prepared = await prepareClient(bot, rngRef.current);
      if (!prepared.ok) {
        engine.pause();
        setMode('step');
        setProblem({ side, message: prepared.message });
        setSnap(engine.snapshot());
        return;
      }
      const result = await engine.playTurn(prepared.client);
      if (result.fatal) {
        engine.pause();
        setMode('step');
        setProblem({ side, message: result.fatal });
      }
      setSnap(engine.snapshot());
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [engine, cap, capBypass]);

  // The auto loop: schedule the next ply while the game runs in auto mode.
  useEffect(() => {
    if (problem || capHit || mode !== 'auto' || snap.status !== 'playing') return;
    const timer = setTimeout(() => {
      void playOne();
    }, snap.speedMs);
    return () => clearTimeout(timer);
  }, [mode, snap, playOne, problem, capHit]);

  // Record the result once the game ends.
  useEffect(() => {
    if (snap.status !== 'over' || recordedRef.current) return;
    recordedRef.current = true;
    recordTableResult(snap.winner);
  }, [snap.status, snap.winner]);

  // One line from each mind when the game ends.
  useEffect(() => {
    if (snap.status !== 'over' || postGame) return;
    setPostGame(
      postGameTalk(
        engine.botFor('w'),
        engine.botFor('b'),
        { winner: snap.winner },
        snap.moves.length,
        snap.moods,
      ),
    );
  }, [snap.status, snap.winner, snap.moves.length, snap.moods, engine, postGame]);

  // Keep the last game, so the log screen and the table still have it.
  useEffect(() => {
    setArchive({
      startedAt: startedAtRef.current,
      savedAt: Date.now(),
      status: snap.status,
      result: snap.result,
      winner: snap.winner,
      resigned: snap.resigned,
      fen: snap.fen,
      callCount: snap.callCount,
      speedMs: snap.speedMs,
      moves: snap.moves,
      bots: { white: engine.botFor('w'), black: engine.botFor('b') },
      postGame,
    });
  }, [snap, engine, postGame]);

  const refresh = () => setSnap(engine.snapshot());

  const startFresh = () => {
    const nextBots =
      getTableBots() ?? { white: engine.botFor('w'), black: engine.botFor('b') };
    const next = new GameEngine(nextBots, {
      speedMs: getSettings().speedMs,
      rng: rngRef.current,
    });
    recordedRef.current = false;
    startedAtRef.current = Date.now();
    setProblem(null);
    setSheet(null);
    setPostGame(null);
    setCapHit(false);
    setCapBypass(false);
    setCapDismissed(false);
    setLeftResult(false);
    setCap(getSettings().costCap);
    setMode('auto');
    setEngine(next);
    setSnap(next.snapshot());
  };

  const onSwapSides = () => {
    swapSlots();
    startFresh();
  };

  const onPauseResume = () => {
    if (snap.status === 'over') return;
    if (snap.status === 'playing' && mode === 'auto') {
      engine.pause();
      setMode('step');
    } else {
      engine.resume();
      setMode('auto');
      setCapDismissed(false);
    }
    refresh();
  };

  const onStep = async () => {
    if (snap.status === 'over' || busyRef.current || problem) return;
    engine.resume();
    setMode('step');
    await playOne();
    engine.pause();
    refresh();
  };

  const onBoardMove = (from: string, to: string, promotion?: PromotionPiece) => {
    if (mode !== 'step' || snap.status === 'over' || problem) return;
    engine.playManualMove(`${from}${to}${promotion ?? ''}`);
    setSnap(engine.snapshot());
  };

  const onResign = (side: Side) => {
    engine.resign(side);
    setSheet(null);
    refresh();
  };

  const onSpeed = (ms: number) => {
    engine.setSpeed(ms);
    updateSettings({ speedMs: ms });
    refresh();
  };

  const continuePastCap = () => {
    setCapBypass(true);
    setCapHit(false);
    setCapDismissed(true);
    engine.resume();
    setMode('auto');
    refresh();
  };

  const stopAtCap = () => {
    engine.pause();
    setMode('step');
    setCapHit(false);
    setCapDismissed(true);
    refresh();
  };

  const whiteBot = engine.botFor('w');
  const blackBot = engine.botFor('b');
  const latest = snap.moves[snap.moves.length - 1] ?? null;
  const capReached = cap > 0 && !capBypass && snap.callCount >= cap;
  const showCapDialog = snap.status !== 'over' && (capHit || (capReached && !capDismissed));
  const interactive = mode === 'step' && snap.status !== 'over' && !problem;
  const playing = snap.status === 'playing' && mode === 'auto';
  const sheetTitle = sheet === 'menu' ? 'Game menu' : sheet === 'moves' ? 'Moves' : 'Table talk';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={styles.iconButton}
        >
          <Icon name="back" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.topTitles}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {whiteBot.persona.name} vs {blackBot.persona.name}
          </Text>
          <Text style={styles.topMeta} numberOfLines={1}>
            {snap.status === 'over'
              ? 'Game over'
              : mode === 'step'
                ? `Step mode · ${sideLabel(snap.turn)} to move`
                : `${sideLabel(snap.turn)} to move · ${snap.moves.length} ${snap.moves.length === 1 ? 'move' : 'moves'}`}
          </Text>
        </View>
        <Pressable
          onPress={() => setSheet('menu')}
          accessibilityRole="button"
          accessibilityLabel="Open game menu"
          hitSlop={8}
          style={styles.iconButton}
        >
          <Icon name="more" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.middle}>
        <SidePanel
          side="b"
          bot={blackBot}
          mood={snap.moods.b}
          active={snap.turn === 'b' && snap.status !== 'over'}
          thinking={playing && snap.turn === 'b'}
          materialDiff={snap.material.b - snap.material.w}
        />

        <View style={styles.boardWrap}>
          <Board
            fen={snap.fen}
            size={boardSize}
            lastMove={snap.lastMove}
            checkSquare={snap.checkSquare}
            moves={boardMoves}
            interactive={interactive}
            onMove={onBoardMove}
          />
        </View>

        <SidePanel
          side="w"
          bot={whiteBot}
          mood={snap.moods.w}
          active={snap.turn === 'w' && snap.status !== 'over'}
          thinking={playing && snap.turn === 'w'}
          materialDiff={snap.material.w - snap.material.b}
        />
      </View>

      <Pressable
        onPress={() => setSheet('talk')}
        accessibilityRole="button"
        accessibilityLabel="Open table talk"
        style={({ pressed }) => [styles.talkBar, pressed && { opacity: 0.85 }]}
      >
        <View
          style={[
            styles.talkRail,
            { backgroundColor: latest?.side === 'b' ? colors.blackSide : colors.accent },
          ]}
        />
        {latest ? (
          <View style={styles.talkBody}>
            <Text style={styles.talkName} numberOfLines={1}>
              {engine.botFor(latest.side).persona.name} · {latest.san}
            </Text>
            <Text style={styles.talkText} numberOfLines={2}>
              {latest.say
                ? `“${latest.say}”`
                : latest.source === 'manual'
                  ? 'Played by hand.'
                  : '…'}
            </Text>
          </View>
        ) : (
          <Text style={styles.talkEmpty}>The minds are watching each other.</Text>
        )}
        <Icon name="chevron" size={16} color={colors.textFaint} />
      </Pressable>

      {problem ? (
        <Card style={[styles.problem, { borderColor: colors.danger }]}>
          <Text style={styles.problemTitle}>The game is paused</Text>
          <Text style={styles.problemText}>{problem.message}</Text>
          <View style={styles.problemButtons}>
            <Button
              label="Open settings"
              size="sm"
              variant="primary"
              onPress={() => router.push('/settings')}
            />
            <Button
              label="Try again"
              size="sm"
              onPress={() => {
                setProblem(null);
                engine.resume();
                setMode('auto');
                setSnap(engine.snapshot());
              }}
            />
          </View>
        </Card>
      ) : null}

      <View style={styles.dock}>
        <View style={styles.dockRow}>
          <Button
            label={playing ? 'Pause' : 'Resume'}
            icon={playing ? 'pause' : 'play'}
            variant="primary"
            onPress={onPauseResume}
            disabled={snap.status === 'over'}
            style={styles.flex}
          />
          <Button
            label="Step"
            icon="step"
            onPress={() => void onStep()}
            disabled={snap.status === 'over' || busy || Boolean(problem)}
            style={styles.flex}
          />
        </View>
        <View style={styles.dockRow}>
          <Text style={styles.speedLabel}>Speed</Text>
          {SPEEDS.map((speed) => (
            <Chip
              key={speed.ms}
              label={speed.label}
              small
              active={snap.speedMs === speed.ms}
              onPress={() => onSpeed(speed.ms)}
            />
          ))}
          <View style={styles.flex} />
          <Pressable
            onPress={() => setSheet('moves')}
            accessibilityRole="button"
            accessibilityLabel="Open moves"
            hitSlop={4}
            style={styles.movesButton}
          >
            <Icon name="log" size={16} color={colors.textMuted} />
            <Text style={styles.movesButtonText}>Moves</Text>
          </Pressable>
        </View>
      </View>

      {/* Result dialog */}
      <Dialog
        visible={snap.status === 'over' && !leftResult}
        title={snap.result ?? 'Game over'}
        onRequestClose={() => router.back()}
      >
        {postGame ? (
          <View style={styles.postRows}>
            <View style={styles.postRow}>
              <Monogram avatar={whiteBot.avatar} name={whiteBot.persona.name} size={32} />
              <View style={styles.postBody}>
                <Text style={styles.postName} numberOfLines={1}>
                  {whiteBot.persona.name}
                </Text>
                <Text style={styles.postText}>{postGame.w}</Text>
              </View>
            </View>
            <View style={styles.postRow}>
              <Monogram avatar={blackBot.avatar} name={blackBot.persona.name} size={32} />
              <View style={styles.postBody}>
                <Text style={styles.postName} numberOfLines={1}>
                  {blackBot.persona.name}
                </Text>
                <Text style={styles.postText}>{postGame.b}</Text>
              </View>
            </View>
          </View>
        ) : null}
        <View style={styles.dialogButtons}>
          <Button label="Rematch" icon="play" variant="primary" onPress={startFresh} style={styles.flex} />
          <Button
            label="Game log"
            onPress={() => {
              // Close the dialog before leaving, so it cannot sit over the log screen.
              setLeftResult(true);
              router.replace('/log');
            }}
            style={styles.flex}
          />
        </View>
        <Button label="Back to the table" variant="quiet" onPress={() => router.back()} />
      </Dialog>

      {/* Cost cap dialog */}
      <Dialog visible={showCapDialog} title="The cost cap is reached" onClose={stopAtCap}>
        <Text style={styles.dialogText}>
          This game made {snap.callCount} model {snap.callCount === 1 ? 'call' : 'calls'}. The cap is{' '}
          {cap}. Pause here, or continue and pay for more calls.
        </Text>
        <View style={styles.dialogButtons}>
          <Button label="Continue anyway" variant="primary" onPress={continuePastCap} style={styles.flex} />
          <Button label="Stop here" onPress={stopAtCap} style={styles.flex} />
        </View>
        <Button
          label="Open settings"
          variant="quiet"
          onPress={() => {
            stopAtCap();
            router.push('/settings');
          }}
        />
      </Dialog>

      {/* Sheets */}
      <Sheet visible={sheet !== null} title={sheetTitle} onClose={() => setSheet(null)}>
        {sheet === 'menu' ? (
          <>
            <SectionTitle>Speed</SectionTitle>
            <View style={styles.sheetChips}>
              {SPEEDS.map((speed) => (
                <Chip
                  key={speed.ms}
                  label={speed.label}
                  active={snap.speedMs === speed.ms}
                  onPress={() => onSpeed(speed.ms)}
                />
              ))}
            </View>
            <Button label="Rematch" icon="play" variant="primary" onPress={startFresh} />
            <Button label="Swap sides" icon="swap" onPress={onSwapSides} />
            <Button
              label="Game log"
              icon="log"
              onPress={() => {
                setSheet(null);
                router.push('/log');
              }}
            />
            {snap.status !== 'over' ? (
              <>
                <SectionTitle>Resign</SectionTitle>
                <Button
                  label={`${whiteBot.persona.name} resigns`}
                  variant="danger"
                  onPress={() => onResign('w')}
                />
                <Button
                  label={`${blackBot.persona.name} resigns`}
                  variant="danger"
                  onPress={() => onResign('b')}
                />
              </>
            ) : null}
            <Hint>
              This game made {snap.callCount} model {snap.callCount === 1 ? 'call' : 'calls'}.
              {cap > 0 ? ` Cap: ${cap}.` : ' No cap set.'} {snap.moves.length}{' '}
              {snap.moves.length === 1 ? 'move' : 'moves'} played.
            </Hint>
          </>
        ) : null}

        {sheet === 'moves' ? (
          snap.moves.length === 0 ? (
            <Hint>No moves yet.</Hint>
          ) : (
            snap.moves.map((record) => (
              <View key={`${record.ply}-${record.uci}`} style={styles.moveRow}>
                <Text style={styles.moveNumber}>{Math.ceil(record.ply / 2)}{record.side === 'w' ? '.' : '…'}</Text>
                <Text style={styles.moveSan}>{record.san}</Text>
                <View style={styles.moveBody}>
                  <Text style={styles.moveName} numberOfLines={1}>
                    {engine.botFor(record.side).persona.name}
                    {record.source === 'blunder' ? ' · blundered' : ''}
                    {record.source === 'fallback' ? ' · lost the thread' : ''}
                    {record.source === 'retry' ? ' · second try' : ''}
                    {record.source === 'manual' ? ' · played by hand' : ''}
                  </Text>
                  <Text style={styles.moveReason} numberOfLines={1}>
                    {record.reason}
                  </Text>
                </View>
                <MoodTag mood={record.moodAfter} small />
              </View>
            ))
          )
        ) : null}

        {sheet === 'talk' ? (
          snap.moves.length === 0 ? (
            <Hint>No lines yet. The table talk starts with the first move.</Hint>
          ) : (
            snap.moves
              .filter((record) => record.say.trim().length > 0)
              .map((record) => (
                <View key={`talk-${record.ply}`} style={styles.talkRow}>
                  <SideTag side={record.side} small />
                  <View style={styles.talkRowBody}>
                    <Text style={styles.talkRowName} numberOfLines={1}>
                      {engine.botFor(record.side).persona.name} · {record.san}
                    </Text>
                    <Text style={styles.talkRowText}>“{record.say}”</Text>
                  </View>
                </View>
              ))
          )
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: S.md },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingVertical: S.sm,
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    topTitles: { flex: 1, alignItems: 'center', gap: 1 },
    topTitle: { ...TYPE.label, color: colors.text, fontWeight: '700' },
    topMeta: { ...TYPE.caption, color: colors.textMuted, fontSize: 11 },
    middle: { flex: 1, justifyContent: 'center', gap: S.sm },
    boardWrap: { alignItems: 'center' },
    panel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      minHeight: 58,
    },
    panelBody: { flex: 1, gap: 3 },
    panelName: { ...TYPE.bodyStrong, color: colors.text, fontSize: 14 },
    panelMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    material: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    talkBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      padding: S.sm,
      paddingLeft: S.xs,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      marginBottom: S.sm,
      minHeight: 48,
    },
    talkRail: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
    talkBody: { flex: 1, gap: 1 },
    talkName: { ...TYPE.caption, color: colors.textMuted, fontSize: 11, fontWeight: '700' },
    talkText: { ...TYPE.caption, color: colors.text, fontSize: 12, lineHeight: 16 },
    talkEmpty: { ...TYPE.caption, color: colors.textFaint, flex: 1, fontStyle: 'italic' },
    problem: { gap: S.sm, marginBottom: S.sm },
    problemTitle: { ...TYPE.label, color: colors.danger, fontWeight: '700' },
    problemText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    problemButtons: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
    dock: { gap: S.sm, paddingBottom: S.xs },
    dockRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
    flex: { flex: 1 },
    speedLabel: { ...TYPE.caption, color: colors.textFaint, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
    movesButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: S.md,
      minHeight: 40,
      borderRadius: R.pill,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    movesButtonText: { ...TYPE.caption, color: colors.text, fontWeight: '700' },
    postRows: { gap: S.md },
    postRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
    postBody: { flex: 1, gap: 2 },
    postName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    postText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    dialogButtons: { flexDirection: 'row', gap: S.sm, marginTop: S.xs },
    dialogText: { ...TYPE.body, color: colors.textMuted },
    sheetChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    moveRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingVertical: S.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    moveNumber: { ...TYPE.caption, color: colors.textFaint, width: 28 },
    moveSan: { ...TYPE.label, color: colors.text, fontWeight: '700', width: 52 },
    moveBody: { flex: 1 },
    moveName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '600' },
    moveReason: { ...TYPE.caption, color: colors.textFaint, fontStyle: 'italic' },
    talkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm, paddingVertical: S.xs },
    talkRowBody: { flex: 1, gap: 2 },
    talkRowName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    talkRowText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text },
    missingText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
    iconHit: { width: HIT, height: HIT },
  });
