import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { prepareClient } from '../src/providers';
import { GameEngine, type TableLine } from '../src/logic/engine';
import { postGameTalk } from '../src/logic/postgame';
import { createRng } from '../src/logic/random';
import { getBotsState, recordResult, swapBotSides } from '../src/state/bots';
import { setArchive } from '../src/state/lastGame';
import { getSettings, updateSettings } from '../src/state/settings';
import { useStyles } from '../src/state/theme';
import type { Bot, Side } from '../src/types/bot';
import type { GameSnapshot } from '../src/types/game';
import { Board } from '../src/components/Board';
import { Avatar } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { MoodBadge } from '../src/components/MoodBadge';
import { SideHeader } from '../src/components/SideHeader';
import { TableTalk } from '../src/components/TableTalk';
import { RADIUS, SPACING, type Palette } from '../src/theme';

const SPEEDS = [
  { label: 'Slow', ms: 1800 },
  { label: 'Normal', ms: 900 },
  { label: 'Fast', ms: 400 },
];

type LoopMode = 'auto' | 'manual';

export default function GameScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const rngRef = useRef(createRng(20260101));
  const startedAtRef = useRef(Date.now());

  const [engine, setEngine] = useState(() => {
    const bots = getBotsState();
    const settings = getSettings();
    return new GameEngine(bots, { speedMs: settings.speedMs, rng: rngRef.current });
  });
  const [snap, setSnap] = useState<GameSnapshot>(() => engine.snapshot());
  const [mode, setMode] = useState<LoopMode>('auto');
  const [resignOpen, setResignOpen] = useState(false);
  const [problem, setProblem] = useState<{ side: Side; message: string } | null>(null);
  const [postGame, setPostGame] = useState<{ w: string; b: string } | null>(null);
  const [cap, setCap] = useState(() => getSettings().costCap);
  const [capHit, setCapHit] = useState(false);
  const [capBypass, setCapBypass] = useState(false);
  const busyRef = useRef(false);
  const recordedRef = useRef(false);
  const moveListRef = useRef<ScrollViewInstance | null>(null);

  const boardSize = useMemo(() => {
    const raw = Math.min(width - SPACING.lg * 2, 440);
    return Math.floor(raw / 8) * 8;
  }, [width]);

  // Settings (speed and the cost cap) may change while the game is open.
  useFocusEffect(
    useCallback(() => {
      const settings = getSettings();
      setCap(settings.costCap);
      engine.setSpeed(settings.speedMs);
      setSnap(engine.snapshot());
    }, [engine]),
  );

  const talk: TableLine[] = useMemo(
    () =>
      snap.moves.map((record) => ({
        ply: record.ply,
        side: record.side,
        name: engine.botFor(record.side).persona.name,
        say: record.say,
        mood: record.moodAfter,
        san: record.san,
      })),
    [snap.moves, engine],
  );

  /** One ply: one model call, one legal move. */
  const playOne = useCallback(async () => {
    if (busyRef.current) return;
    if (cap > 0 && !capBypass && engine.snapshot().callCount >= cap) {
      engine.pause();
      setMode('manual');
      setCapHit(true);
      setSnap(engine.snapshot());
      return;
    }
    busyRef.current = true;
    try {
      const side = engine.snapshot().turn;
      const bot = engine.botFor(side);
      const prepared = await prepareClient(bot, rngRef.current);
      if (!prepared.ok) {
        engine.pause();
        setMode('manual');
        setProblem({ side, message: prepared.message });
        setSnap(engine.snapshot());
        return;
      }
      const result = await engine.playTurn(prepared.client);
      if (result.fatal) {
        engine.pause();
        setMode('manual');
        setProblem({ side, message: result.fatal });
      }
      setSnap(engine.snapshot());
    } finally {
      busyRef.current = false;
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

  useEffect(() => {
    const timer = setTimeout(() => moveListRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [snap.moves.length]);

  useEffect(() => {
    if (snap.status !== 'over' || recordedRef.current) return;
    recordedRef.current = true;
    recordResult(snap.winner);
  }, [snap.status, snap.winner]);

  // One line from each bot when the game ends.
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

  // Keep the last game, so the log screen and a restart still have it.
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

  const onPauseResume = () => {
    if (snap.status === 'over') return;
    if (snap.status === 'paused') {
      engine.resume();
      setMode('auto');
    } else {
      engine.pause();
      setMode('manual');
    }
    refresh();
  };

  const onNextMove = async () => {
    if (snap.status === 'over') return;
    engine.resume();
    setMode('manual');
    await playOne();
    engine.pause();
    refresh();
  };

  const startFresh = (nextBots = getBotsState()) => {
    const next = new GameEngine(nextBots, {
      speedMs: getSettings().speedMs,
      rng: rngRef.current,
    });
    recordedRef.current = false;
    startedAtRef.current = Date.now();
    setProblem(null);
    setResignOpen(false);
    setPostGame(null);
    setCapHit(false);
    setCapBypass(false);
    setCap(getSettings().costCap);
    setMode('auto');
    setEngine(next);
    setSnap(next.snapshot());
  };

  const onSwapSides = () => {
    swapBotSides();
    startFresh(getBotsState());
  };

  const onResign = (side: Side) => {
    engine.resign(side);
    setResignOpen(false);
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
    engine.resume();
    setMode('auto');
    refresh();
  };

  const whiteBot: Bot = engine.botFor('w');
  const blackBot: Bot = engine.botFor('b');
  const thinking = snap.status === 'playing';
  const capReached = cap > 0 && !capBypass && snap.callCount >= cap && snap.status !== 'over';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headers}>
        <SideHeader
          bot={whiteBot}
          mood={snap.moods.w}
          active={snap.turn === 'w' && thinking}
          thinking={snap.turn === 'w' && thinking}
          material={snap.material.w}
          opponentMaterial={snap.material.b}
          align="left"
        />
        <SideHeader
          bot={blackBot}
          mood={snap.moods.b}
          active={snap.turn === 'b' && thinking}
          thinking={snap.turn === 'b' && thinking}
          material={snap.material.b}
          opponentMaterial={snap.material.w}
          align="right"
        />
      </View>

      <View style={styles.boardWrap}>
        <Board
          fen={snap.fen}
          size={boardSize}
          lastMove={snap.lastMove}
          checkSquare={snap.checkSquare}
          orientation="w"
        />
      </View>

      {problem ? (
        <View style={styles.problem}>
          <Text style={styles.problemTitle}>The game is paused</Text>
          <Text style={styles.problemText}>{problem.message}</Text>
          <View style={styles.problemButtons}>
            <Button
              label="Open Integrations"
              variant="primary"
              compact
              onPress={() => router.push('/settings')}
            />
            <Button
              label="Try again"
              compact
              onPress={() => {
                setProblem(null);
                engine.resume();
                setMode('auto');
                setSnap(engine.snapshot());
              }}
            />
          </View>
        </View>
      ) : null}

      {capHit || capReached ? (
        <View style={styles.capCard}>
          <Text style={styles.capTitle}>The cost cap is reached</Text>
          <Text style={styles.capText}>
            This game made {snap.callCount} model {snap.callCount === 1 ? 'call' : 'calls'}. The cap
            is {cap}. Pause here, or continue and pay for more calls.
          </Text>
          <View style={styles.problemButtons}>
            <Button label="Continue anyway" variant="primary" compact onPress={continuePastCap} />
            <Button
              label="Stop here"
              compact
              onPress={() => {
                engine.pause();
                setMode('manual');
                setCapHit(false);
                refresh();
              }}
            />
            <Button label="Settings" compact onPress={() => router.push('/settings')} />
          </View>
        </View>
      ) : null}

      {snap.status === 'over' ? (
        <View style={styles.result}>
          <Text style={styles.resultText}>{snap.result ?? 'Game over.'}</Text>

          {postGame ? (
            <View style={styles.postRows}>
              <View style={styles.postRow}>
                <Avatar avatar={whiteBot.avatar} size={34} />
                <View style={styles.postBody}>
                  <Text style={styles.postName}>{whiteBot.persona.name}</Text>
                  <Text style={styles.postText}>{postGame.w}</Text>
                </View>
              </View>
              <View style={styles.postRow}>
                <Avatar avatar={blackBot.avatar} size={34} />
                <View style={styles.postBody}>
                  <Text style={styles.postName}>{blackBot.persona.name}</Text>
                  <Text style={styles.postText}>{postGame.b}</Text>
                </View>
              </View>
            </View>
          ) : null}

          <View style={styles.resultButtons}>
            <Button label="Rematch" variant="primary" compact onPress={() => startFresh()} />
            <Button label="Game log" compact onPress={() => router.push('/log')} />
            <Button label="New bots" compact onPress={() => router.push('/setup')} />
          </View>
        </View>
      ) : null}

      <TableTalk lines={talk} />

      <View style={styles.controls}>
        <View style={styles.controlRow}>
          <Button
            label={snap.status === 'paused' ? 'Resume' : 'Pause'}
            compact
            onPress={onPauseResume}
            disabled={snap.status === 'over'}
            style={styles.flexButton}
          />
          <Button
            label="Next move"
            compact
            onPress={() => void onNextMove()}
            disabled={snap.status === 'over'}
            style={styles.flexButton}
          />
          <Button
            label="Resign"
            variant="danger"
            compact
            onPress={() => setResignOpen((open) => !open)}
            disabled={snap.status === 'over'}
            style={styles.flexButton}
          />
        </View>

        {resignOpen ? (
          <View style={styles.resignRow}>
            <Button
              label={`${whiteBot.persona.name} resigns`}
              compact
              onPress={() => onResign('w')}
              style={styles.flexButton}
            />
            <Button
              label={`${blackBot.persona.name} resigns`}
              compact
              onPress={() => onResign('b')}
              style={styles.flexButton}
            />
          </View>
        ) : null}

        <View style={styles.controlRow}>
          <Button label="Rematch" compact onPress={() => startFresh()} style={styles.flexButton} />
          <Button label="Swap sides" compact onPress={onSwapSides} style={styles.flexButton} />
          <Button label="Game log" compact onPress={() => router.push('/log')} style={styles.flexButton} />
        </View>

        <View style={styles.speedRow}>
          <Text style={styles.speedLabel}>Speed</Text>
          {SPEEDS.map((speed) => {
            const active = snap.speedMs === speed.ms;
            return (
              <Text
                key={speed.ms}
                onPress={() => onSpeed(speed.ms)}
                style={[styles.speedPill, active && styles.speedPillActive]}
              >
                {speed.label}
              </Text>
            );
          })}
        </View>

        <Text style={styles.cost}>
          This game made {snap.callCount} model {snap.callCount === 1 ? 'call' : 'calls'}.
          {cap > 0 ? ` Cap: ${cap}.` : ' No cap set.'} {snap.moves.length} moves played.
        </Text>
      </View>

      <View style={styles.moveListWrap}>
        <Text style={styles.moveListTitle}>MOVES</Text>
        <ScrollView ref={moveListRef} style={styles.moveList} nestedScrollEnabled>
          {snap.moves.length === 0 ? (
            <Text style={styles.empty}>No moves yet.</Text>
          ) : (
            snap.moves.map((record) => (
              <View key={`${record.ply}-${record.uci}`} style={styles.moveRow}>
                <Text style={styles.moveNumber}>
                  {Math.ceil(record.ply / 2)}
                  {record.side === 'w' ? '.' : '…'}
                </Text>
                <Text style={styles.moveSan}>{record.san}</Text>
                <View style={styles.moveBody}>
                  <Text style={styles.moveName} numberOfLines={1}>
                    {engine.botFor(record.side).persona.name}
                    {record.source === 'blunder' ? '  · blundered' : ''}
                    {record.source === 'fallback' ? '  · lost the thread' : ''}
                    {record.source === 'retry' ? '  · second try' : ''}
                  </Text>
                  <Text style={styles.moveReason} numberOfLines={1}>
                    {record.reason}
                  </Text>
                </View>
                <MoodBadge mood={record.moodAfter} small />
              </View>
            ))
          )}
        </ScrollView>
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xxl },
    headers: { flexDirection: 'row', gap: SPACING.sm },
    boardWrap: { alignItems: 'center', marginVertical: SPACING.xs },
    result: {
      backgroundColor: colors.panel,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.gold,
      padding: SPACING.md,
      gap: SPACING.sm,
    },
    resultText: { color: colors.goldSoft, fontSize: 15, fontWeight: '700' },
    resultButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
    postRows: { gap: 10 },
    postRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    postBody: { flex: 1 },
    postName: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
    postText: { color: colors.text, fontSize: 13, lineHeight: 18 },
    problem: {
      backgroundColor: colors.panel,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.danger,
      padding: SPACING.md,
      gap: 8,
    },
    problemTitle: { color: colors.danger, fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
    problemText: { color: colors.text, fontSize: 14, lineHeight: 20 },
    problemButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
    capCard: {
      backgroundColor: colors.panel,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.gold,
      padding: SPACING.md,
      gap: 8,
    },
    capTitle: { color: colors.gold, fontSize: 13, fontWeight: '700' },
    capText: { color: colors.text, fontSize: 13, lineHeight: 19 },
    controls: { gap: SPACING.sm },
    controlRow: { flexDirection: 'row', gap: SPACING.sm },
    resignRow: { flexDirection: 'row', gap: SPACING.sm },
    flexButton: { flex: 1 },
    speedRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    speedLabel: { color: colors.textDim, fontSize: 11, letterSpacing: 1, fontWeight: '700' },
    speedPill: {
      color: colors.textMuted,
      fontSize: 12,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: colors.line,
      overflow: 'hidden',
    },
    speedPillActive: {
      color: '#1A140A',
      backgroundColor: colors.gold,
      borderColor: colors.gold,
      fontWeight: '700',
    },
    cost: { color: colors.textDim, fontSize: 11 },
    moveListWrap: { gap: 6 },
    moveListTitle: { color: colors.textDim, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
    moveList: { maxHeight: 190, backgroundColor: colors.panel, borderRadius: RADIUS.md, padding: 6 },
    moveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
    moveNumber: { color: colors.textDim, fontSize: 11, width: 26 },
    moveSan: { color: colors.text, fontSize: 13, fontWeight: '700', width: 52 },
    moveBody: { flex: 1 },
    moveName: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
    moveReason: { color: colors.textDim, fontSize: 11, fontStyle: 'italic' },
    empty: { color: colors.textDim, fontSize: 12, padding: 8 },
  });
