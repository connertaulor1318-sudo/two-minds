import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { Bot, Mood, Side } from '../types/bot';
import { otherSide, sideLabel } from '../types/bot';
import type { EngineState, GameSnapshot } from '../types/game';
import type { BoardMove } from '../logic/boardMoves';
import { Board, type PromotionPiece } from '../board/Board';
import { GameEngine } from '../logic/engine';
import { prepareClient } from '../providers';
import { postGameTalk } from '../logic/postgame';
import { formatEloChange } from '../logic/elo';
import { createRng } from '../logic/random';
import { selfUpdateProfile } from '../logic/profileAI';
import { getMind, getTableBots, getTableSlots, recordGameResult, swapSlots, updateMind } from '../state/minds';
import { deletePausedGame, getPausedGame, savePausedGame, type PausedGame } from '../state/paused';
import { setArchive } from '../state/lastGame';
import { getSettings, updateSettings } from '../state/settings';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, MoodTag, SideTag } from '../ui/Controls';
import { ChatStrip } from '../ui/ChatStrip';
import { EvalBar, EVAL_BAR_SPACE } from '../ui/EvalBar';
import { Dialog, Sheet } from '../ui/Overlay';
import { Icon } from '../ui/Icons';
import { ThinkingDots } from '../ui/Thinking';
import { desktopGameMetrics, desktopMessageName, desktopMessageText, useDesktopLayout } from '../design/layout';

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
          <Text style={styles.eloText}>Elo {bot.elo ?? 1200}</Text>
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
  const params = useLocalSearchParams<{ id?: string }>();
  const pausedId = typeof params.id === 'string' && params.id.length > 0 ? params.id : null;
  const paused: PausedGame | null = getPausedGame(pausedId);
  const bots: { white: Bot; black: Bot } | null = paused ? paused.state.bots : getTableBots();
  const slots = getTableSlots();
  const sameMindOnTable = !paused && slots.white !== null && slots.white === slots.black;

  if (sameMindOnTable) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>A mind cannot play against itself</Text>
          <Text style={styles.missingText}>
            Pick a different mind for White or Black on the table, then start the game.
          </Text>
          <Button label="Back to the table" variant="primary" onPress={() => router.replace('/')} />
        </View>
      </SafeAreaView>
    );
  }

  if (pausedId && !paused) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>This saved game is gone</Text>
          <Text style={styles.missingText}>It may have been deleted from Ongoing games.</Text>
          <Button label="Back to the table" variant="primary" onPress={() => router.replace('/')} />
        </View>
      </SafeAreaView>
    );
  }

  if (!bots || bots.white.id === bots.black.id) {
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

  return <GameTable key={paused ? paused.id : `${bots.white.id}-${bots.black.id}`} initialBots={bots} paused={paused} />;
}

function GameTable({
  initialBots,
  paused,
}: {
  initialBots: { white: Bot; black: Bot };
  paused: PausedGame | null;
}) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const { width, height } = useWindowDimensions();
  const rngRef = useRef(createRng(Date.now() % 1000000007));
  const startedAtRef = useRef(paused ? Date.now() - paused.elapsedMs : Date.now());
  const busyRef = useRef(false);
  const runRef = useRef(0);
  const recordedRef = useRef(false);
  const profileDoneRef = useRef(false);

  const [gameId, setGameId] = useState(paused ? paused.id : `table-${Date.now()}`);
  const [engine, setEngine] = useState(() => {
    const settings = getSettings();
    if (paused) {
      const restored = GameEngine.fromState(paused.state, {
        speedMs: settings.speedMs,
        rng: rngRef.current,
      });
      if (paused.auto && restored.snapshot().status === 'paused') restored.resume();
      return restored;
    }
    return new GameEngine(initialBots, {
      speedMs: settings.speedMs,
      rng: rngRef.current,
      fullTalk: settings.talkMode === 'full',
    });
  });
  const [snap, setSnap] = useState<GameSnapshot>(() => engine.snapshot());
  const [mode, setMode] = useState<LoopMode>(paused ? (paused.auto ? 'auto' : 'step') : 'auto');
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState(paused?.state.orientation === 'b');
  const [showEval, setShowEval] = useState(() => getSettings().showEvalBar);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [problem, setProblem] = useState<{ side: Side; message: string } | null>(null);
  const [fallbackPost, setFallbackPost] = useState<{ w: string; b: string } | null>(null);
  const [eloInfo, setEloInfo] = useState<{
    whiteBefore: number;
    blackBefore: number;
    whiteAfter: number;
    blackAfter: number;
    whiteDelta: number;
    blackDelta: number;
  } | null>(null);
  const [cap, setCap] = useState(() => getSettings().costCap);
  const [capHit, setCapHit] = useState(false);
  const [capBypass, setCapBypass] = useState(false);
  const [capDismissed, setCapDismissed] = useState(false);
  const [leftResult, setLeftResult] = useState(false);

  // The board makes room for the sidebar, the side panel, the eval bar and the player panels.
  const desktop = useMemo(
    () =>
      wide
        ? desktopGameMetrics({
            width,
            height,
            wide,
            showEval,
            evalSpace: EVAL_BAR_SPACE,
            maxBoard: 680,
            minBoard: 280,
          })
        : null,
    [wide, width, height, showEval],
  );
  const boardSize = useMemo(() => {
    if (desktop) return desktop.boardSize;
    const usable = width - S.md * 2 - (showEval ? EVAL_BAR_SPACE : 0);
    const raw = Math.min(usable, height * (problem ? 0.3 : 0.42), 440);
    return Math.max(200, Math.floor(raw / 8) * 8);
  }, [desktop, width, height, problem, showEval]);

  useFocusEffect(
    useCallback(() => {
      const settings = getSettings();
      setCap(settings.costCap);
      setShowEval(settings.showEvalBar);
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

  /** One step: one opening line, one move, or one closing line. One model call at most. */
  const playOneStep = useCallback(async () => {
    if (busyRef.current) return;
    const run = runRef.current;
    const current = () => runRef.current === run;
    const before = engine.snapshot();
    const over = before.status === 'over';
    const closingSide = over ? engine.nextClosingSide() : null;
    const openingSide = over ? null : engine.nextOpeningSide();
    if (over && !closingSide) return;
    if (!over && cap > 0 && !capBypass && before.callCount >= cap) {
      engine.pause();
      setMode('step');
      setCapHit(true);
      setSnap(engine.snapshot());
      return;
    }
    const side: Side = over ? (closingSide as Side) : openingSide ?? before.turn;
    busyRef.current = true;
    setBusy(true);
    try {
      const bot = engine.botFor(side);
      const prepared = await prepareClient(bot, rngRef.current);
      if (!current()) return;
      if (!prepared.ok) {
        if (!over) engine.pause();
        setMode('step');
        setProblem({ side, message: prepared.message });
        setSnap(engine.snapshot());
        return;
      }
      if (over) {
        await engine.playClosing(prepared.client);
      } else if (openingSide) {
        await engine.playOpening(prepared.client);
      } else {
        const result = await engine.playTurn(prepared.client);
        if (result.fatal && current()) {
          engine.pause();
          setMode('step');
          setProblem({ side, message: result.fatal });
        }
      }
      // A rematch or swap started while this step was waiting: drop its result.
      if (!current()) return;
      setSnap(engine.snapshot());
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [engine, cap, capBypass]);

  // The auto loop: schedule the next step while the game runs in auto mode.
  useEffect(() => {
    if (problem || capHit || mode !== 'auto' || busy) return;
    const hasWork = snap.status !== 'over' ? true : !snap.closingDone;
    if (!hasWork) return;
    const timer = setTimeout(() => {
      void playOneStep();
    }, snap.status === 'over' ? 260 : snap.speedMs);
    return () => clearTimeout(timer);
  }, [mode, snap, busy, playOneStep, problem, capHit]);

  // Keep the unfinished game on the phone after every move, line and mode change.
  useEffect(() => {
    if (snap.status === 'over') return;
    const white = engine.botFor('w');
    const black = engine.botFor('b');
    const state: EngineState = {
      ...engine.exportState(),
      orientation: flipped ? 'b' : undefined,
    };
    savePausedGame({
      id: gameId,
      kind: 'table',
      savedAt: Date.now(),
      startedAt: startedAtRef.current,
      whiteName: white.persona.name,
      blackName: black.persona.name,
      whiteId: white.id,
      blackId: black.id,
      moves: snap.moves.length,
      elapsedMs: Math.max(0, Date.now() - startedAtRef.current),
      tournamentId: null,
      tournamentName: null,
      round: null,
      auto: mode === 'auto',
      state,
    });
  }, [snap, mode, flipped, engine, gameId]);

  // Record the result once the game ends: Elo, record and history.
  useEffect(() => {
    if (snap.status !== 'over' || recordedRef.current) return;
    recordedRef.current = true;
    deletePausedGame(gameId);
    const record = recordGameResult({
      whiteId: engine.botFor('w').id,
      blackId: engine.botFor('b').id,
      winner: snap.winner,
      result: snap.result ?? 'Game over.',
    });
    if (record) setEloInfo(record);
  }, [snap.status, snap.winner, snap.result, engine, gameId]);

  // One line from each mind when the game ends, if the closing talk did not run.
  useEffect(() => {
    if (snap.status !== 'over' || fallbackPost) return;
    setFallbackPost(
      postGameTalk(
        engine.botFor('w'),
        engine.botFor('b'),
        { winner: snap.winner },
        snap.moves.length,
        snap.moods,
      ),
    );
  }, [snap.status, snap.winner, snap.moves.length, snap.moods, engine, fallbackPost]);

  // After the closing talk, each mind may write a line in its own profile.
  useEffect(() => {
    if (snap.status !== 'over' || !snap.closingDone || profileDoneRef.current) return;
    profileDoneRef.current = true;
    if (!getSettings().profileUpdates) return;
    const whiteId = engine.botFor('w').id;
    const blackId = engine.botFor('b').id;
    // An old saved self-game must not write the same profile twice.
    if (whiteId === blackId) return;
    let alive = true;
    void (async () => {
      let calls = 0;
      for (const side of ['w', 'b'] as Side[]) {
        const mindId = side === 'w' ? whiteId : blackId;
        const bot = getMind(mindId);
        if (!bot) continue;
        const opponent = engine.botFor(otherSide(side)).persona.name;
        const outcome = snap.winner === null ? 'draw' : snap.winner === side ? 'win' : 'loss';
        const result = await selfUpdateProfile(
          { ...bot, side },
          {
            outcome,
            opponentName: opponent,
            result: snap.result ?? 'Game over.',
            moves: snap.moves.length,
          },
        );
        calls += result.calls;
        if (alive) updateMind(bot.id, { profile: result.profile });
      }
      if (alive && calls > 0) {
        engine.noteCalls(calls);
        setSnap(engine.snapshot());
      }
    })();
    return () => {
      alive = false;
    };
  }, [snap.status, snap.closingDone, snap.winner, snap.result, snap.moves.length, engine]);

  const closingLines = snap.conversation.filter((line) => line.phase === 'closing');
  const closingW = closingLines.filter((line) => line.side === 'w').slice(-1)[0]?.text;
  const closingB = closingLines.filter((line) => line.side === 'b').slice(-1)[0]?.text;
  const postGame = useMemo(
    () =>
      closingW || closingB || fallbackPost
        ? { w: closingW ?? fallbackPost?.w ?? '', b: closingB ?? fallbackPost?.b ?? '' }
        : null,
    [closingW, closingB, fallbackPost],
  );

  // Keep the last game, so the log screen still has it.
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
      conversation: snap.conversation,
      elo: eloInfo
        ? {
            whiteBefore: eloInfo.whiteBefore,
            blackBefore: eloInfo.blackBefore,
            whiteAfter: eloInfo.whiteAfter,
            blackAfter: eloInfo.blackAfter,
          }
        : null,
      tournamentName: null,
    });
  }, [snap, engine, postGame, eloInfo]);

  const refresh = () => setSnap(engine.snapshot());

  const startFresh = () => {
    // Never start a game where a mind plays against itself.
    const nextBots =
      getTableBots() ?? { white: engine.botFor('w'), black: engine.botFor('b') };
    if (nextBots.white.id === nextBots.black.id) return;
    runRef.current += 1;
    deletePausedGame(gameId);
    const settings = getSettings();
    const next = new GameEngine(nextBots, {
      speedMs: settings.speedMs,
      rng: rngRef.current,
      fullTalk: settings.talkMode === 'full',
    });
    recordedRef.current = false;
    profileDoneRef.current = false;
    startedAtRef.current = Date.now();
    setGameId(`table-${Date.now()}`);
    setProblem(null);
    setSheet(null);
    setFallbackPost(null);
    setEloInfo(null);
    setCapHit(false);
    setCapBypass(false);
    setCapDismissed(false);
    setLeftResult(false);
    setCap(settings.costCap);
    setShowEval(settings.showEvalBar);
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
    const run = runRef.current;
    engine.resume();
    setMode('step');
    await playOneStep();
    if (runRef.current !== run) return;
    engine.pause();
    refresh();
  };

  const onBoardMove = (from: string, to: string, promotion?: PromotionPiece) => {
    if (mode !== 'step' || snap.status === 'over' || problem || busyRef.current) return;
    engine.playManualMove(`${from}${to}${promotion ?? ''}`);
    setSnap(engine.snapshot());
  };

  const onResign = (side: Side) => {
    // Wait for the move in flight, so a resignation never lands between a model reply and its move.
    if (busyRef.current) return;
    engine.resign(side);
    setSheet(null);
    refresh();
  };

  const onSpeed = (ms: number) => {
    engine.setSpeed(ms);
    updateSettings({ speedMs: ms });
    refresh();
  };

  const saveForLater = () => {
    engine.pause();
    const white = engine.botFor('w');
    const black = engine.botFor('b');
    const state: EngineState = { ...engine.exportState(), orientation: flipped ? 'b' : undefined };
    savePausedGame({
      id: gameId,
      kind: 'table',
      savedAt: Date.now(),
      startedAt: startedAtRef.current,
      whiteName: white.persona.name,
      blackName: black.persona.name,
      whiteId: white.id,
      blackId: black.id,
      moves: snap.moves.length,
      elapsedMs: Math.max(0, Date.now() - startedAtRef.current),
      tournamentId: null,
      tournamentName: null,
      round: null,
      auto: false,
      state,
    });
    setSheet(null);
    router.back();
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
  const capReached = cap > 0 && !capBypass && snap.callCount >= cap && snap.status !== 'over';
  const showCapDialog = snap.status !== 'over' && (capHit || (capReached && !capDismissed));
  const interactive = mode === 'step' && snap.status !== 'over' && !problem && !busy;
  const playing = snap.status === 'playing' && mode === 'auto';
  const orientation = flipped ? 'b' : 'w';
  const sheetTitle = sheet === 'menu' ? 'Game menu' : sheet === 'moves' ? 'Moves' : 'Conversation';
  const hasWork = snap.status !== 'over' || !snap.closingDone;

  const topBar = (
    <View style={styles.topBar}>
      <IconButton icon="back" label="Back" onPress={() => router.back()} size={40} />
      <View style={styles.topTitles}>
        <Text style={styles.topTitle} numberOfLines={1}>
          {whiteBot.persona.name} vs {blackBot.persona.name}
        </Text>
        <Text style={styles.topMeta} numberOfLines={1}>
          {snap.status === 'over'
            ? snap.closingDone
              ? 'Game over'
              : 'Game over · last words…'
            : mode === 'step'
              ? `Step mode · ${snap.status === 'paused' ? 'paused' : `${sideLabel(snap.turn)} to move`}`
              : `${sideLabel(snap.turn)} to move · ${snap.moves.length} ${snap.moves.length === 1 ? 'move' : 'moves'}`}
        </Text>
      </View>
      <IconButton icon="more" label="Game menu" onPress={() => setSheet('menu')} size={40} />
    </View>
  );

  const middle = (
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
          <View style={styles.boardRow}>
            {showEval ? <EvalBar fen={snap.fen} height={boardSize} orientation={orientation} /> : null}
            <Board
              fen={snap.fen}
              size={boardSize}
              lastMove={snap.lastMove}
              checkSquare={snap.checkSquare}
              moves={boardMoves}
              interactive={interactive}
              onMove={onBoardMove}
              orientation={orientation}
            />
          </View>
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
  );

  const chat = (
    <ChatStrip
      lines={snap.conversation}
      bots={{
        w: { name: whiteBot.persona.name, avatar: whiteBot.avatar },
        b: { name: blackBot.persona.name, avatar: blackBot.avatar },
      }}
      onPress={() => setSheet('talk')}
      fill={wide}
    />
  );
  const talkCount = snap.conversation.length;

  const problemCard = problem ? (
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
                if (snap.status !== 'over') engine.resume();
                setMode('auto');
                setSnap(engine.snapshot());
              }}
            />
          </View>
        </Card>
      ) : null;

  const dock = (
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
            onPress={() => setFlipped((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={flipped ? 'Flip the board to White at the bottom' : 'Flip the board to Black at the bottom'}
            hitSlop={4}
            style={[styles.movesButton, flipped && { borderColor: colors.accent }]}
          >
            <Icon name="flip" size={16} color={flipped ? colors.accent : colors.textMuted} />
            <Text style={styles.movesButtonText}>{flipped ? 'Black view' : 'Flip'}</Text>
          </Pressable>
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
  );

  return (
    <SafeAreaView style={[styles.safe, wide && styles.safeWide]} edges={['top', 'bottom']}>
      {wide ? (
        <View style={styles.desktopShell}>
          <View style={styles.desktopMain}>
            {topBar}
            <View style={styles.desktopBoardArea}>{middle}</View>
          </View>
          <View style={[styles.desktopSide, { width: desktop?.sideWidth ?? 380 }]}>
            <View style={styles.desktopPanel}>
              <View style={styles.desktopSideHead}>
                <Text style={styles.desktopSideTitle}>Conversation</Text>
                <Text style={styles.desktopSideCount}>
                  {talkCount} {talkCount === 1 ? 'line' : 'lines'}
                </Text>
              </View>
              <View style={styles.desktopChat}>{chat}</View>
            </View>
            {problemCard}
            <View style={styles.dockCard}>{dock}</View>
          </View>
        </View>
      ) : (
        <>
          {topBar}
          {middle}
          {chat}
          {problemCard}
          {dock}
        </>
      )}

      {/* Result dialog */}
      <Dialog
        visible={snap.status === 'over' && !leftResult}
        title={snap.result ?? 'Game over'}
        onRequestClose={() => router.back()}
      >
        {postGame ? (
          <View style={styles.postRows}>
            {(closingW || closingB || snap.closingDone) && (
              <SectionTitle>{snap.closingDone ? 'Last words' : 'Last words…'}</SectionTitle>
            )}
            <View style={styles.postRow}>
              <Monogram avatar={whiteBot.avatar} name={whiteBot.persona.name} size={32} />
              <View style={[styles.postBody, wide && styles.postBodyWide]}>
                <Text style={[styles.postName, wide && desktopMessageName]} numberOfLines={1}>
                  {whiteBot.persona.name}
                </Text>
                <Text style={[styles.postText, wide && desktopMessageText]}>{postGame.w}</Text>
              </View>
            </View>
            <View style={styles.postRow}>
              <Monogram avatar={blackBot.avatar} name={blackBot.persona.name} size={32} />
              <View style={[styles.postBody, wide && styles.postBodyWide]}>
                <Text style={[styles.postName, wide && desktopMessageName]} numberOfLines={1}>
                  {blackBot.persona.name}
                </Text>
                <Text style={[styles.postText, wide && desktopMessageText]}>{postGame.b}</Text>
              </View>
            </View>
          </View>
        ) : null}
        {eloInfo ? (
          <View style={styles.eloRows}>
            <SectionTitle>Elo</SectionTitle>
            <Text style={styles.eloLine}>
              {whiteBot.persona.name}: {formatEloChange(eloInfo.whiteBefore, eloInfo.whiteAfter)}
            </Text>
            <Text style={styles.eloLine}>
              {blackBot.persona.name}: {formatEloChange(eloInfo.blackBefore, eloInfo.blackAfter)}
            </Text>
          </View>
        ) : null}
        <View style={styles.dialogButtons}>
          <Button label="Rematch" icon="play" variant="primary" onPress={startFresh} style={styles.flex} />
          <Button
            label="Game log"
            onPress={() => {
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
            {snap.status !== 'over' ? (
              <Button label="Pause and save for later" icon="pause" onPress={saveForLater} />
            ) : null}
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
              {snap.moves.length === 1 ? 'move' : 'moves'} played. Unfinished games are saved on this
              device and listed under Ongoing games on the Table tab.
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
          snap.conversation.length === 0 ? (
            <Hint>
              {hasWork ? 'No lines yet. The minds will talk before the first move.' : 'No lines in this game.'}
            </Hint>
          ) : (
            snap.conversation.map((line) => (
              <View key={line.id} style={[styles.talkRow, wide && styles.talkRowWide]}>
                <Monogram
                  avatar={engine.botFor(line.side).avatar}
                  name={engine.botFor(line.side).persona.name}
                  size={wide ? 32 : 28}
                />
                <View style={[styles.talkRowBody, wide && styles.talkRowBodyWide]}>
                  <Text style={[styles.talkRowName, wide && desktopMessageName]} numberOfLines={1}>
                    {engine.botFor(line.side).persona.name}
                    {line.phase === 'opening'
                      ? ' · opening'
                      : line.phase === 'closing'
                        ? ' · after the game'
                        : line.san
                          ? ` · ${line.san}`
                          : ''}
                  </Text>
                  <Text style={[styles.talkRowText, wide && desktopMessageText]}>“{line.text}”</Text>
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
    safeWide: { paddingHorizontal: S.lg },
    desktopShell: { flex: 1, flexDirection: 'row', gap: S.lg, paddingTop: S.xs, paddingBottom: S.md },
    desktopMain: { flex: 1, minWidth: 0 },
    desktopBoardArea: { flex: 1, justifyContent: 'center', minHeight: 0 },
    desktopSide: { gap: S.md, paddingTop: S.xs, minHeight: 0 },
    desktopPanel: {
      flex: 1,
      minHeight: 140,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      paddingHorizontal: S.md,
      paddingTop: S.md,
      paddingBottom: S.sm,
      gap: S.xs,
      shadowColor: colors.shadow,
      shadowOpacity: 0.2,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 1,
    },
    desktopSideHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.xs },
    desktopSideTitle: {
      ...TYPE.overline,
      color: colors.textMuted,
      textTransform: 'uppercase',
    },
    desktopSideCount: { ...TYPE.caption, color: colors.textFaint, fontSize: 10 },
    desktopChat: { flex: 1, minHeight: 110, minWidth: 0 },
    dockCard: {
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      padding: S.md,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 5 },
      elevation: 1,
    },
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
    boardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    panel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      minHeight: 54,
      shadowColor: colors.shadow,
      shadowOpacity: 0.14,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    panelBody: { flex: 1, gap: 3 },
    panelName: { ...TYPE.bodyStrong, color: colors.text, fontSize: 14 },
    panelMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    eloText: { ...TYPE.caption, color: colors.textMuted, fontSize: 10, fontWeight: '700' },
    material: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    problem: { gap: S.sm, marginBottom: S.sm, borderColor: colors.danger },
    problemTitle: { ...TYPE.label, color: colors.danger, fontWeight: '700' },
    problemText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    problemButtons: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
    dock: { gap: S.sm, paddingBottom: S.xs },
    dockRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm, flexWrap: 'wrap' },
    flex: { flex: 1 },
    speedLabel: { ...TYPE.caption, color: colors.textFaint, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
    movesButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: S.sm,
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
    postBodyWide: { gap: 4 },
    postName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    postText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    eloRows: { gap: 4 },
    eloLine: { ...TYPE.caption, color: colors.text, fontSize: 12 },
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
    talkRowWide: { paddingVertical: S.sm },
    talkRowBody: { flex: 1, gap: 2 },
    talkRowBodyWide: { gap: 4 },
    talkRowName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    talkRowText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text },
    missingText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
  });
