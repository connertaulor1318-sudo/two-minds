import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { Bot, DifficultyId, Side } from '../types/bot';
import { sideLabel } from '../types/bot';
import type { EngineState, GameSnapshot, ReactionTrigger } from '../types/game';
import type { BoardMove } from '../logic/boardMoves';
import { Board, type PromotionPiece } from '../board/Board';
import { GameEngine } from '../logic/engine';
import { difficultyFor } from '../logic/difficulty';
import { detectReaction, resultReaction } from '../logic/reaction';
import { currentPlayers, makeHumanBot } from '../logic/human';
import { prepareClient } from '../providers';
import { formatEloChange } from '../logic/elo';
import { createRng } from '../logic/random';
import { selfUpdateProfile } from '../logic/profileAI';
import { getMind, recordGameResult, updateMind } from '../state/minds';
import { deletePausedGame, getPausedGame, savePausedGame, type PausedGame } from '../state/paused';
import { setArchive } from '../state/lastGame';
import { getSettings } from '../state/settings';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { MoodTag } from '../ui/Controls';
import { EvalBar, EVAL_BAR_SPACE } from '../ui/EvalBar';
import { Dialog, Sheet } from '../ui/Overlay';
import { Icon } from '../ui/Icons';
import { ThinkingDots } from '../ui/Thinking';
import { desktopGameMetrics, desktopMessageName, desktopMessageText, useDesktopLayout } from '../design/layout';

const PRESETS: Exclude<DifficultyId, 'custom'>[] = ['beginner', 'casual', 'club', 'expert'];

type SheetName = 'menu' | null;

interface StartConfig {
  bots: { white: Bot; black: Bot };
  humanSide: Side;
}

function parseSide(value: unknown): Side {
  return value === 'b' ? 'b' : 'w';
}

function parsePreset(value: unknown): Exclude<DifficultyId, 'custom'> {
  return PRESETS.includes(value as Exclude<DifficultyId, 'custom'>)
    ? (value as Exclude<DifficultyId, 'custom'>)
    : 'club';
}

export default function PersonaGameScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; mind?: string; color?: string; preset?: string }>();
  const pausedId = typeof params.id === 'string' && params.id.length > 0 ? params.id : null;
  const paused: PausedGame | null = getPausedGame(pausedId);

  const config = useMemo<StartConfig | null>(() => {
    if (paused) {
      return {
        bots: currentPlayers(paused.state.bots),
        humanSide: parseSide(paused.state.humanSide ?? 'w'),
      };
    }
    const mind = getMind(typeof params.mind === 'string' ? params.mind : null);
    if (!mind) return null;
    const humanSide = parseSide(params.color);
    const personaSide: Side = humanSide === 'w' ? 'b' : 'w';
    const persona: Bot = {
      ...mind,
      side: personaSide,
      difficulty: difficultyFor(parsePreset(params.preset)),
    };
    const human = makeHumanBot(humanSide);
    const bots = humanSide === 'w' ? { white: human, black: persona } : { white: persona, black: human };
    return { bots, humanSide };
  }, [paused, params.mind, params.color, params.preset]);

  const loaded = useRef(false);
  if (config && config.bots.white.id === config.bots.black.id) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>A mind cannot play against itself</Text>
          <Text style={styles.missingText}>Pick a different persona for this game.</Text>
          <Button label="Pick a persona" variant="primary" onPress={() => router.replace('/versus')} />
        </View>
      </SafeAreaView>
    );
  }
  if (!config && !loaded.current) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>{pausedId ? 'This saved game is gone' : 'This persona is gone'}</Text>
          <Text style={styles.missingText}>
            {pausedId
              ? 'It may have been deleted from Ongoing games.'
              : 'It may have been archived or burned. Pick another persona.'}
          </Text>
          <Button label="Pick a persona" variant="primary" onPress={() => router.replace('/versus')} />
        </View>
      </SafeAreaView>
    );
  }
  loaded.current = true;
  if (!config) return null;

  return (
    <PersonaTable
      key={paused ? paused.id : `${config.bots.white.id}-${config.bots.black.id}-${config.humanSide}`}
      initialBots={config.bots}
      humanSide={config.humanSide}
      paused={paused}
    />
  );
}

function PersonaTable({
  initialBots,
  humanSide,
  paused,
}: {
  initialBots: { white: Bot; black: Bot };
  humanSide: Side;
  paused: PausedGame | null;
}) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const { width, height } = useWindowDimensions();
  const personaSide: Side = humanSide === 'w' ? 'b' : 'w';
  const rngRef = useRef(createRng(Date.now() % 1000000007));
  const startedAtRef = useRef(paused ? Date.now() - paused.elapsedMs : Date.now());
  const busyRef = useRef(false);
  const runRef = useRef(0);
  const recordedRef = useRef(false);
  const profileDoneRef = useRef(false);
  const openingRef = useRef(false);
  const resultReactionRef = useRef(false);
  const talkChainRef = useRef<Promise<void>>(Promise.resolve());
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const [gameId, setGameId] = useState(paused ? paused.id : `persona-${Date.now()}`);
  const [engine, setEngine] = useState(() => {
    const settings = getSettings();
    if (paused) {
      const restored = GameEngine.fromState({ ...paused.state, bots: currentPlayers(paused.state.bots) }, {
        speedMs: settings.speedMs,
        rng: rngRef.current,
      });
      if (restored.snapshot().status === 'paused') restored.resume();
      return restored;
    }
    return new GameEngine(initialBots, {
      speedMs: settings.speedMs,
      rng: rngRef.current,
      fullTalk: settings.talkMode === 'full',
      humanSide,
    });
  });
  const [snap, setSnap] = useState<GameSnapshot>(() => engine.snapshot());
  const [thinking, setThinking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [showEval, setShowEval] = useState(() => getSettings().showEvalBar);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [eloInfo, setEloInfo] = useState<{
    whiteBefore: number;
    blackBefore: number;
    whiteAfter: number;
    blackAfter: number;
  } | null>(null);
  const [leftResult, setLeftResult] = useState(false);

  const humanBot = engine.botFor(humanSide);
  const humanName = humanBot.persona.name;
  const personaBot = engine.botFor(personaSide);
  const personaName = personaBot.persona.name;

  const desktop = useMemo(
    () =>
      wide
        ? desktopGameMetrics({
            width,
            height,
            wide,
            showEval,
            evalSpace: EVAL_BAR_SPACE,
            maxBoard: 640,
            minBoard: 280,
          })
        : null,
    [wide, width, height, showEval],
  );
  const boardSize = useMemo(() => {
    if (desktop) return desktop.boardSize;
    const usable = width - S.md * 2 - (showEval ? EVAL_BAR_SPACE : 0);
    const raw = Math.min(usable, height * 0.36, 400);
    return Math.max(200, Math.floor(raw / 8) * 8);
  }, [desktop, width, height, showEval]);

  useFocusEffect(
    useCallback(() => {
      const settings = getSettings();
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

  const refresh = () => setSnap(engine.snapshot());

  /** Run one chat reply or reaction in order. Never blocks the board. */
  const enqueueTalk = useCallback(
    (task: () => Promise<void>) => {
      const run = runRef.current;
      talkChainRef.current = talkChainRef.current
        .then(() => {
          // A rematch started: the old game's queued talk must not touch the new game.
          if (runRef.current !== run) return;
          return task();
        })
        .catch(() => {
          // A failed reaction or reply must not stop the game.
        });
    },
    [],
  );

  const enqueueReaction = useCallback(
    (trigger: ReactionTrigger) => {
      const run = runRef.current;
      enqueueTalk(async () => {
        const bot = engine.botFor(personaSide);
        let client = null;
        try {
          const prepared = await prepareClient(bot, rngRef.current);
          client = prepared.ok ? prepared.client : null;
        } catch {
          client = null;
        }
        await engine.playReaction(client, trigger);
        if (runRef.current !== run) return;
        setSnap(engine.snapshot());
      });
    },
    [engine, enqueueTalk, personaSide],
  );

  // Opening line from the persona, once, when the game starts with talk on.
  useEffect(() => {
    if (openingRef.current) return;
    const side = engine.nextOpeningSide();
    if (!side) return;
    openingRef.current = true;
    const run = runRef.current;
    void (async () => {
      try {
        const bot = engine.botFor(side);
        const prepared = await prepareClient(bot, rngRef.current);
        if (runRef.current !== run) return;
        if (!prepared.ok) {
          setProblem(prepared.message);
          return;
        }
        await engine.playOpening(prepared.client);
        if (runRef.current !== run) return;
        setSnap(engine.snapshot());
      } catch {
        // The opening is nice to have. The game goes on without it.
      }
    })();
  }, [engine]);

  // The persona plays its own moves with its model and difficulty.
  const playPersonaTurn = useCallback(async () => {
    if (busyRef.current) return;
    const run = runRef.current;
    busyRef.current = true;
    setBusy(true);
    setThinking(true);
    try {
      const bot = engine.botFor(personaSide);
      const prepared = await prepareClient(bot, rngRef.current);
      if (runRef.current !== run) return;
      if (!prepared.ok) {
        setProblem(prepared.message);
        return;
      }
      const result = await engine.playTurn(prepared.client);
      if (runRef.current !== run) return;
      if (result.fatal) setProblem(result.fatal);
      setSnap(engine.snapshot());
    } finally {
      busyRef.current = false;
      setBusy(false);
      setThinking(false);
    }
  }, [engine, personaSide]);

  useEffect(() => {
    if (snap.status === 'over' || snap.turn !== personaSide || busy || problem) return;
    const timer = setTimeout(() => {
      void playPersonaTurn();
    }, Math.min(snap.speedMs, 900));
    return () => clearTimeout(timer);
  }, [snap.status, snap.turn, snap.speedMs, busy, problem, personaSide, playPersonaTurn]);

  // Keep the unfinished game and its chat on the phone after every change.
  useEffect(() => {
    if (snap.status === 'over') return;
    const white = engine.botFor('w');
    const black = engine.botFor('b');
    const state: EngineState = {
      ...engine.exportState(),
      orientation: flipped ? personaSide : undefined,
    };
    savePausedGame({
      id: gameId,
      kind: 'persona',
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
  }, [snap, flipped, engine, gameId, personaSide]);

  // Record the result once: Elo for the persona, history, archive.
  useEffect(() => {
    if (snap.status !== 'over' || recordedRef.current) return;
    recordedRef.current = true;
    deletePausedGame(gameId);
    const white = engine.botFor('w');
    const black = engine.botFor('b');
    const record = recordGameResult({
      whiteId: white.id,
      blackId: black.id,
      whiteName: white.persona.name,
      blackName: black.persona.name,
      winner: snap.winner,
      result: snap.result ?? 'Game over.',
    });
    if (record) setEloInfo(record);
  }, [snap.status, snap.winner, snap.result, engine, gameId]);

  // A result reaction in chat, tied to the real result and eval.
  useEffect(() => {
    if (snap.status !== 'over' || resultReactionRef.current) return;
    resultReactionRef.current = true;
    const last = snap.moves[snap.moves.length - 1];
    enqueueReaction(
      resultReaction({
        personaSide,
        fen: snap.fen,
        winner: snap.winner,
        result: snap.result,
        ply: snap.moves.length,
        lastSan: last?.san,
      }),
    );
  }, [snap.status, snap.fen, snap.winner, snap.result, snap.moves, personaSide, enqueueReaction]);

  // After the game the persona may write a line in its own profile.
  useEffect(() => {
    if (snap.status !== 'over' || profileDoneRef.current) return;
    profileDoneRef.current = true;
    if (!getSettings().profileUpdates) return;
    const mindId = engine.botFor(personaSide).id;
    let alive = true;
    void (async () => {
      try {
        const bot = getMind(mindId);
        if (!bot) return;
        const outcome = snap.winner === null ? 'draw' : snap.winner === personaSide ? 'win' : 'loss';
        const result = await selfUpdateProfile(
          { ...bot, side: personaSide },
          {
            outcome,
            opponentName: humanName,
            result: snap.result ?? 'Game over.',
            moves: snap.moves.length,
          },
        );
        if (alive) updateMind(bot.id, { profile: result.profile });
      } catch {
        // A profile update must never break the result screen.
      }
    })();
    return () => {
      alive = false;
    };
  }, [snap.status, snap.winner, snap.result, snap.moves.length, engine, personaSide, humanName]);

  // Keep the last game for the log screen.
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
      postGame: null,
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
  }, [snap, engine, eloInfo]);

  // Scroll the chat to the newest line.
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: false });
    }, 40);
    return () => clearTimeout(timer);
  }, [snap.conversation.length]);

  const onBoardMove = (from: string, to: string, promotion?: PromotionPiece) => {
    if (snap.status === 'over' || busyRef.current || problem) return;
    if (snap.turn !== humanSide) return;
    const before = engine.snapshot();
    const result = engine.playHumanMove(`${from}${to}${promotion ?? ''}`);
    if (result.error || !result.record) return;
    const after = engine.snapshot();
    setSnap(after);
    const trigger = detectReaction({
      personaSide,
      beforeFen: before.fen,
      afterFen: after.fen,
      move: result.record,
      gameOver: after.status === 'over',
      winner: after.winner,
      result: after.result,
      ply: after.moves.length,
    });
    // The result reaction is added once by the result effect below.
    if (trigger && trigger.kind !== 'result') enqueueReaction(trigger);
  };

  const sendChat = () => {
    const text = input.trim();
    if (!text) return;
    const line = engine.pushHumanChat(text);
    if (!line) return;
    setInput('');
    setSnap(engine.snapshot());
    const run = runRef.current;
    enqueueTalk(async () => {
      const bot = engine.botFor(personaSide);
      let client = null;
      try {
        const prepared = await prepareClient(bot, rngRef.current);
        client = prepared.ok ? prepared.client : null;
      } catch {
        client = null;
      }
      await engine.playChatReply(client);
      if (runRef.current !== run) return;
      setSnap(engine.snapshot());
    });
  };

  const startFresh = () => {
    const settings = getSettings();
    // Pick up the Elo and profile written by the finished game.
    const savedPersona = getMind(personaBot.id);
    const nextPersona: Bot = savedPersona
      ? { ...savedPersona, side: personaSide, difficulty: personaBot.difficulty }
      : { ...personaBot };
    const nextHuman = makeHumanBot(humanSide);
    const fresh: { white: Bot; black: Bot } =
      humanSide === 'w' ? { white: nextHuman, black: nextPersona } : { white: nextPersona, black: nextHuman };
    // Never start a game where a mind plays against itself.
    if (fresh.white.id === fresh.black.id) return;
    runRef.current += 1;
    deletePausedGame(gameId);
    const next = new GameEngine(fresh, {
      speedMs: settings.speedMs,
      rng: rngRef.current,
      fullTalk: settings.talkMode === 'full',
      humanSide,
    });
    recordedRef.current = false;
    profileDoneRef.current = false;
    openingRef.current = false;
    resultReactionRef.current = false;
    talkChainRef.current = Promise.resolve();
    startedAtRef.current = Date.now();
    setGameId(`persona-${Date.now()}`);
    setProblem(null);
    setSheet(null);
    setEloInfo(null);
    setLeftResult(false);
    setShowEval(settings.showEvalBar);
    setEngine(next);
    setSnap(next.snapshot());
  };

  const onResign = (side: Side) => {
    // Wait for the persona move in flight, so a resignation never lands mid-reply.
    if (busyRef.current) return;
    engine.resign(side);
    setSheet(null);
    refresh();
  };

  const saveForLater = () => {
    setSheet(null);
    router.back();
  };

  const over = snap.status === 'over';
  const yourTurn = snap.turn === humanSide && !over && !busy && !problem;
  const orientation = flipped ? personaSide : humanSide;
  const metaText = over
    ? 'Game over'
    : snap.turn === humanSide
      ? problem
        ? 'Paused'
        : thinking
          ? `${personaName} is thinking…`
          : 'Your move'
      : `${personaName} to move`;

  const eloPersonaLine = eloInfo
    ? `${personaName}: ${formatEloChange(
        personaSide === 'w' ? eloInfo.whiteBefore : eloInfo.blackBefore,
        personaSide === 'w' ? eloInfo.whiteAfter : eloInfo.blackAfter,
      )}`
    : null;

  const topBar = (
    <View style={styles.topBar}>
      <IconButton icon="back" label="Back" onPress={() => router.back()} size={40} />
      <View style={styles.topTitles}>
        <Text style={styles.topTitle} numberOfLines={1}>
          {humanName} vs {personaName}
        </Text>
        <Text style={styles.topMeta} numberOfLines={1}>
          {metaText} · {snap.moves.length} {snap.moves.length === 1 ? 'move' : 'moves'}
        </Text>
      </View>
      <IconButton icon="more" label="Game menu" onPress={() => setSheet('menu')} size={40} />
    </View>
  );

  const middle = (
      <View style={styles.middle}>
        <View style={styles.personaPanel}>
          <Monogram avatar={personaBot.avatar} name={personaName} size={36} />
          <View style={styles.panelBody}>
            <Text style={styles.panelName} numberOfLines={1}>
              {personaName}
            </Text>
            <View style={styles.panelMeta}>
              <Text style={styles.metaText}>{sideLabel(personaSide)}</Text>
              <MoodTag mood={snap.moods[personaSide]} small />
              <Text style={styles.eloText}>Elo {personaBot.elo ?? 1200}</Text>
            </View>
          </View>
          <ThinkingDots active={thinking || (snap.turn === personaSide && !over && !problem)} color={colors.accent} />
        </View>

        <View style={styles.boardWrap}>
          <View style={styles.boardRow}>
            {showEval ? <EvalBar fen={snap.fen} height={boardSize} orientation={orientation} /> : null}
            <Board
              fen={snap.fen}
              size={boardSize}
              lastMove={snap.lastMove}
              checkSquare={snap.checkSquare}
              moves={boardMoves}
              interactive={yourTurn}
              onMove={onBoardMove}
              orientation={orientation}
            />
          </View>
        </View>
        <View style={styles.boardFooter}>
          <Monogram avatar={humanBot.avatar} name={humanName} size={28} />
          <Text numberOfLines={1} style={[styles.youTag, { flex: 1 }]}>
            {humanName} · {sideLabel(humanSide)}
            {yourTurn ? ' · your move' : ''}
          </Text>
          <Pressable
            onPress={() => setFlipped((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={flipped ? 'Flip the board' : 'Flip the board'}
            hitSlop={4}
            style={[styles.movesButton, flipped && { borderColor: colors.accent }]}
          >
            <Icon name="flip" size={16} color={flipped ? colors.accent : colors.textMuted} />
            <Text style={styles.movesButtonText}>{flipped ? 'Flipped' : 'Flip'}</Text>
          </Pressable>
        </View>
      </View>
  );

  const problemCard = problem ? (
        <Card style={[styles.problem, { borderColor: colors.danger }]}>
          <Text style={styles.problemTitle}>The game is paused</Text>
          <Text style={styles.problemText}>{problem}</Text>
          <View style={styles.problemButtons}>
            <Button label="Open settings" size="sm" variant="primary" onPress={() => router.push('/settings')} />
            <Button
              label="Try again"
              size="sm"
              onPress={() => {
                setProblem(null);
                refresh();
              }}
            />
          </View>
        </Card>
      ) : null;

  const chatCard = (
    <View style={[styles.chatCard, wide && styles.chatCardWide]}>
        <ScrollView
          ref={scrollRef}
          style={styles.chatScroll}
          contentContainerStyle={[styles.chatBody, wide && styles.chatBodyWide]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {snap.conversation.length === 0 ? (
            <Hint>Say hello, or make a move. {personaName} will talk to you here.</Hint>
          ) : (
            snap.conversation.map((line) => {
              const fromHuman = line.side === humanSide;
              if (fromHuman) {
                return (
                  <View key={line.id} style={styles.chatRowMine}>
                    <View style={[styles.chatBubbleMine, wide && styles.chatBubbleWide]}>
                      <Monogram avatar={humanBot.avatar} name={humanName} size={wide ? 28 : 24} />
                      <Text style={[styles.chatMineName, wide && desktopMessageName]}>{humanName}</Text>
                      <Text style={[styles.chatText, wide && desktopMessageText]}>{line.text}</Text>
                    </View>
                  </View>
                );
              }
              return (
                <View key={line.id} style={[styles.chatRow, wide && styles.chatRowWide]}>
                  <Monogram avatar={personaBot.avatar} name={personaName} size={wide ? 28 : 24} />
                  <View style={[styles.chatBubble, wide && styles.chatBubbleWide]}>
                    <Text style={[styles.chatName, wide && desktopMessageName]} numberOfLines={1}>
                      {personaName}
                      {line.phase === 'reaction' ? ' · reaction' : ''}
                    </Text>
                    <Text style={[styles.chatText, wide && desktopMessageText]}>{line.text}</Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
        <View style={styles.chatInputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={sendChat}
            placeholder={`Message ${personaName}…`}
            placeholderTextColor={colors.textFaint}
            returnKeyType="send"
            blurOnSubmit={false}
            editable={!over}
            style={styles.chatInput}
            accessibilityLabel="Chat message"
          />
          <Button label="Send" icon="chat" size="sm" variant="primary" onPress={sendChat} disabled={input.trim().length === 0 || over} />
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
            {problemCard}
            {chatCard}
          </View>
        </View>
      ) : (
        <>
          {topBar}
          {middle}
          {problemCard}
          {chatCard}
        </>
      )}

      {/* Result dialog */}
      <Dialog visible={over && !leftResult} title={snap.result ?? 'Game over'} onRequestClose={() => router.back()}>
        {eloPersonaLine ? (
          <View style={styles.eloRows}>
            <SectionTitle>Elo</SectionTitle>
            <Text style={styles.eloLine}>{eloPersonaLine}</Text>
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

      <Sheet visible={sheet !== null} title="Game menu" onClose={() => setSheet(null)}>
        {snap.status !== 'over' ? (
          <>
            <Button label="Pause and save for later" icon="pause" onPress={saveForLater} />
            <SectionTitle>Resign</SectionTitle>
            <Button label="You resign" variant="danger" onPress={() => onResign(humanSide)} />
            <Button label={`${personaName} resigns`} variant="danger" onPress={() => onResign(personaSide)} />
          </>
        ) : (
          <Button label="Rematch" icon="play" variant="primary" onPress={startFresh} />
        )}
        <Button
          label="Game log"
          icon="log"
          onPress={() => {
            setSheet(null);
            router.push('/log');
          }}
        />
        <Hint>
          This game made {snap.callCount} model {snap.callCount === 1 ? 'call' : 'calls'}. {snap.moves.length}{' '}
          {snap.moves.length === 1 ? 'move' : 'moves'} played. The game and its chat are saved on this
          device and listed under Ongoing games on the Table tab.
        </Hint>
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
    chatCardWide: { marginTop: 0, marginBottom: 0, flex: 1 },
    topBar: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.sm },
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
    middle: { gap: S.sm },
    personaPanel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    panelBody: { flex: 1, gap: 3 },
    panelName: { ...TYPE.bodyStrong, color: colors.text, fontSize: 14 },
    panelMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    metaText: { ...TYPE.caption, color: colors.textMuted, fontSize: 10, fontWeight: '700' },
    eloText: { ...TYPE.caption, color: colors.textMuted, fontSize: 10, fontWeight: '700' },
    boardWrap: { alignItems: 'center' },
    boardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    boardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.sm },
    youTag: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    movesButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: S.sm,
      minHeight: 34,
      borderRadius: R.pill,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    movesButtonText: { ...TYPE.caption, color: colors.text, fontWeight: '700' },
    problem: { gap: S.sm, marginTop: S.sm, borderColor: colors.danger },
    problemTitle: { ...TYPE.label, color: colors.danger, fontWeight: '700' },
    problemText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    problemButtons: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
    chatCard: {
      flex: 1,
      marginTop: S.sm,
      marginBottom: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    chatScroll: { flex: 1 },
    chatBody: { padding: S.sm, gap: S.sm },
    chatBodyWide: { padding: S.md, gap: S.md },
    chatRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingRight: S.xl },
    chatRowWide: { gap: S.sm },
    chatBubble: {
      flex: 1,
      gap: 2,
      paddingHorizontal: S.sm,
      paddingVertical: 6,
      borderRadius: R.md,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.line,
    },
    chatBubbleWide: {
      gap: 4,
      maxWidth: '88%',
      paddingHorizontal: S.md,
      paddingVertical: 10,
      borderRadius: R.lg,
    },
    chatName: { ...TYPE.caption, color: colors.textMuted, fontSize: 10, fontWeight: '700' },
    chatText: { ...TYPE.caption, color: colors.text, fontSize: 13, lineHeight: 17 },
    chatRowMine: { alignItems: 'flex-end', paddingLeft: S.xl },
    chatBubbleMine: {
      gap: 2,
      paddingHorizontal: S.sm,
      paddingVertical: 6,
      borderRadius: R.md,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    chatMineName: { ...TYPE.caption, color: colors.accent, fontSize: 10, fontWeight: '700' },
    chatInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      padding: S.sm,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    chatInput: {
      flex: 1,
      minHeight: 40,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
      color: colors.text,
      ...TYPE.body,
      fontSize: 14,
    },
    eloRows: { gap: 4 },
    eloLine: { ...TYPE.caption, color: colors.text, fontSize: 12 },
    dialogButtons: { flexDirection: 'row', gap: S.sm, marginTop: S.xs },
    flex: { flex: 1 },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text },
    missingText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
  });
