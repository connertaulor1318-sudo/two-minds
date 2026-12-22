import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { Bot, Side } from '../types/bot';
import type { EngineState, GameSnapshot } from '../types/game';
import type { Tournament, TournamentFormat, TournamentGame } from '../types/tournament';
import { Board } from '../board/Board';
import { GameEngine } from '../logic/engine';
import { prepareClient } from '../providers';
import { createRng } from '../logic/random';
import { postGameTalk } from '../logic/postgame';
import { formatDuration } from '../logic/format';
import { START_ELO, formatEloChange } from '../logic/elo';
import { selfUpdateProfile } from '../logic/profileAI';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  createTournament,
  pendingGame,
  recordTournamentGame,
  standings,
} from '../logic/tournament';
import { getMind, getMinds, getTableBots, recordGameResult, updateMind } from '../state/minds';
import { deletePausedGame, getPausedGame, savePausedGame } from '../state/paused';
import {
  getTournament,
  subscribeTournaments,
  upsertTournament,
} from '../state/tournaments';
import { setArchive } from '../state/lastGame';
import { getSettings } from '../state/settings';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, Segmented } from '../ui/Controls';
import { ChatStrip } from '../ui/ChatStrip';
import { EvalBar, EVAL_BAR_SPACE } from '../ui/EvalBar';
import { Dialog } from '../ui/Overlay';
import { Icon } from '../ui/Icons';
import { desktopContentWidth, desktopPageStyle, useDesktopLayout } from '../design/layout';
import { TextField } from '../ui/TextField';
import { ScrollArea } from '../ui/Scrollbar';

const FORMAT_LABEL: Record<TournamentFormat, string> = {
  roundRobin: 'Round robin',
  knockout: 'Knockout',
};

const STATUS_LABEL: Record<Tournament['status'], string> = {
  running: 'Running',
  paused: 'Paused',
  over: 'Finished',
};

const BUDGETS = [0, 60, 120, 240, 480];

const SPEEDS = [
  { ms: 1800, label: 'Slow' },
  { ms: 900, label: 'Normal' },
  { ms: 400, label: 'Fast' },
  { ms: 140, label: 'Instant' },
];

const FORMAT_OPTIONS: { value: TournamentFormat; label: string }[] = [
  { value: 'roundRobin', label: 'Round robin' },
  { value: 'knockout', label: 'Knockout' },
];

function gameCountFor(format: TournamentFormat, count: number): number {
  if (count < 2) return 0;
  return format === 'roundRobin' ? (count * (count - 1)) / 2 : count - 1;
}

export default function TournamentScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : 'new';
  if (id === 'new') return <SetupView />;
  return <RunView id={id} />;
}

function SetupView() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const minds = useMemo<Bot[]>(() => getMinds(), []);
  const [selected, setSelected] = useState<string[]>(() => {
    const ids: string[] = [];
    const table = getTableBots();
    if (table) {
      for (const id of [table.white.id, table.black.id]) {
        if (!ids.includes(id)) ids.push(id);
      }
    }
    for (const mind of minds) {
      if (ids.length >= Math.min(4, Math.max(MIN_PLAYERS, ids.length + 1))) break;
      if (!ids.includes(mind.id)) ids.push(mind.id);
    }
    return ids.slice(0, MAX_PLAYERS);
  });
  const [format, setFormat] = useState<TournamentFormat>('roundRobin');
  const [name, setName] = useState('');
  const [budget, setBudget] = useState(120);
  const [note, setNote] = useState<string | null>(null);
  // Two quick taps on Start must not create two tournaments.
  const startingRef = useRef(false);

  const chosen = minds.filter((mind) => selected.includes(mind.id));
  const count = chosen.length;
  const games = gameCountFor(format, count);
  const anyReal = chosen.some((mind) => mind.provider !== 'mock');
  const canStart = count >= MIN_PLAYERS && count <= MAX_PLAYERS;

  const toggle = (mindId: string) => {
    setNote(null);
    setSelected((current) => {
      if (current.includes(mindId)) return current.filter((item) => item !== mindId);
      if (current.length >= MAX_PLAYERS) return current;
      return [...current, mindId];
    });
  };

  const start = () => {
    if (!canStart || startingRef.current) return;
    startingRef.current = true;
    const tournament = createTournament({
      name,
      format,
      players: chosen.map((mind) => ({ id: mind.id, name: mind.persona.name, elo: mind.elo ?? START_ELO })),
      callBudget: budget,
    });
    if (!tournament) {
      startingRef.current = false;
      setNote('Pick at least 3 different minds.');
      return;
    }
    upsertTournament(tournament);
    router.replace(`/tournament?id=${tournament.id}`);
  };

  if (minds.length < MIN_PLAYERS) {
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
          <Text style={styles.topTitle} numberOfLines={1}>
            New tournament
          </Text>
        </View>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>You need 3 minds</Text>
          <Text style={styles.missingText}>
            A tournament needs at least 3 minds. Make more minds first, then come back.
          </Text>
          <Button label="Go to Minds" variant="primary" onPress={() => router.replace('/minds')} />
        </View>
      </SafeAreaView>
    );
  }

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
        <Text style={styles.topTitle} numberOfLines={1}>
          New tournament
        </Text>
        <Button label="Start" size="sm" variant="primary" onPress={start} disabled={!canStart} />
      </View>

      <ScrollArea contentContainerStyle={[styles.content, wide && desktopPageStyle]} keyboardShouldPersistTaps="handled">
        <Card>
          <SectionTitle>Name</SectionTitle>
          <TextField
            label="Tournament name (optional)"
            value={name}
            onChangeText={setName}
            placeholder="e.g. The Autumn Cup"
            maxLength={48}
          />
          <Text style={styles.fieldLabel}>Format</Text>
          <Segmented options={FORMAT_OPTIONS} value={format} onChange={setFormat} />
          <Hint>
            {format === 'roundRobin'
              ? 'Every mind plays every other mind once. Most points wins.'
              : 'Single elimination. The top seeds get byes when the number of minds is not a power of two.'}
          </Hint>
        </Card>

        <Card>
          <SectionTitle>
            Minds ({count} of {MAX_PLAYERS})
          </SectionTitle>
          {minds.map((mind) => {
            const active = selected.includes(mind.id);
            const full = !active && selected.length >= MAX_PLAYERS;
            return (
              <Pressable
                key={mind.id}
                onPress={() => toggle(mind.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${active ? 'Remove' : 'Add'} ${mind.persona.name}`}
                style={({ pressed }) => [
                  styles.pickRow,
                  active && styles.pickRowActive,
                  full && { opacity: 0.4 },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Monogram avatar={mind.avatar} name={mind.persona.name} size={36} />
                <View style={styles.pickBody}>
                  <Text style={styles.pickName} numberOfLines={1}>
                    {mind.persona.name}
                  </Text>
                  <Text style={styles.pickMeta} numberOfLines={1}>
                    Elo {mind.elo ?? START_ELO} · {mind.provider === 'mock' ? 'Mock (offline)' : mind.provider}
                  </Text>
                </View>
                {active ? <Icon name="check" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
          {!canStart ? <Hint>Pick at least {MIN_PLAYERS} minds to start a tournament.</Hint> : null}
        </Card>

        <Card>
          <SectionTitle>Call budget</SectionTitle>
          <View style={styles.chips}>
            {BUDGETS.map((value) => (
              <Chip
                key={value}
                label={value === 0 ? 'No cap' : `${value} calls`}
                small
                active={budget === value}
                onPress={() => setBudget(value)}
              />
            ))}
          </View>
          <Hint>
            {games} {games === 1 ? 'game' : 'games'} in this tournament. Minimum about {games * 4}{' '}
            model calls for the opening and closing talk, plus one for each move. The tournament
            pauses when it reaches the budget and asks before it continues.
          </Hint>
          {anyReal ? (
            <Text style={[styles.warn, { color: colors.warning }]}>
              Some chosen minds use a real provider. Every move makes a paid model call. Pick a
              budget that fits your wallet.
            </Text>
          ) : null}
        </Card>

        {note ? <Text style={styles.note}>{note}</Text> : null}
        <Button
          label="Start tournament"
          icon="trophy"
          variant="primary"
          onPress={start}
          disabled={!canStart}
        />
      </ScrollArea>
    </SafeAreaView>
  );
}

function RunView({ id }: { id: string }) {
  const wide = useDesktopLayout();
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const rngRef = useRef(createRng(Date.now() % 1000000007));
  const busyRef = useRef(false);
  const finalizingRef = useRef(false);
  const startedAtRef = useRef(Date.now());

  const [tournament, setTournament] = useState<Tournament | null>(() => getTournament(id));
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [mode, setMode] = useState<'auto' | 'step'>('auto');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [limit, setLimit] = useState<'budget' | 'cap' | null>(null);
  const [budgetBypass, setBudgetBypass] = useState(false);
  const [capBypass, setCapBypass] = useState(false);
  const [speedMs, setSpeedMs] = useState(() => getSettings().speedMs);
  const [flipped, setFlipped] = useState(false);
  const [showEval, setShowEval] = useState(() => getSettings().showEvalBar);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(() => setTournament(getTournament(id)), [id]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      setShowEval(getSettings().showEvalBar);
    }, [refresh]),
  );

  useEffect(() => subscribeTournaments(refresh), [refresh]);

  const boardSize = useMemo(() => {
    const usable = desktopContentWidth(width, wide) - S.lg * 4 - (showEval ? EVAL_BAR_SPACE + 6 : 0);
    const raw = Math.min(usable, height * 0.36, wide ? 520 : 400);
    return Math.max(192, Math.floor(raw / 8) * 8);
  }, [width, height, showEval, wide]);

  // Bring back a saved live game, or put the game back in the queue.
  useEffect(() => {
    if (engine) return;
    const t = getTournament(id);
    if (!t || t.status === 'over' || !t.currentGameId) return;
    const paused = getPausedGame(t.currentGameId);
    if (paused) {
      const restored = GameEngine.fromState(paused.state, {
        speedMs: getSettings().speedMs,
        rng: rngRef.current,
      });
      startedAtRef.current = Date.now() - paused.elapsedMs;
      const auto = paused.auto && t.status === 'running';
      if (auto) restored.resume();
      else restored.pause();
      setFlipped(paused.state.orientation === 'b');
      setEngine(restored);
      setSnap(restored.snapshot());
      setMode(auto ? 'auto' : 'step');
      return;
    }
    upsertTournament({
      ...t,
      currentGameId: null,
      updatedAt: Date.now(),
      games: t.games.map((game) =>
        game.id === t.currentGameId && game.status === 'playing'
          ? { ...game, status: 'pending' as const }
          : game,
      ),
    });
  }, [id, engine, tournament]);

  // Leaving the screen must not leave the tournament marked Running with nothing playing.
  useEffect(() => {
    return () => {
      const t = getTournament(id);
      if (t && t.status === 'running') {
        upsertTournament({ ...t, status: 'paused', updatedAt: Date.now() });
      }
    };
  }, [id]);

  const pauseTournament = useCallback(() => {
    const t = getTournament(id);
    if (t && t.status === 'running') {
      upsertTournament({ ...t, status: 'paused', updatedAt: Date.now() });
    }
    setMode('step');
  }, [id]);

  const startNextGame = useCallback((): GameEngine | null => {
    const t = getTournament(id);
    if (!t || t.status === 'over') return null;
    // A game is already live. Do not start a second engine for it.
    if (t.currentGameId) return null;
    const game = pendingGame(t);
    if (!game) return null;
    const white = getMind(game.whiteId);
    const black = getMind(game.blackId);
    if (!white || !black) {
      upsertTournament({ ...t, status: 'paused', updatedAt: Date.now() });
      setMode('step');
      setProblem('One of the minds in this game was deleted. The tournament is paused.');
      return null;
    }
    const next = new GameEngine(
      { white: { ...white, side: 'w' }, black: { ...black, side: 'b' } },
      {
        speedMs: getSettings().speedMs,
        rng: rngRef.current,
        fullTalk: getSettings().talkMode === 'full',
      },
    );
    startedAtRef.current = Date.now();
    upsertTournament({
      ...t,
      currentGameId: game.id,
      updatedAt: Date.now(),
      games: t.games.map((item) =>
        item.id === game.id ? { ...item, status: 'playing' as const } : item,
      ),
    });
    setEngine(next);
    setSnap(next.snapshot());
    return next;
  }, [id]);

  const stepOnce = useCallback(async (source?: GameEngine) => {
    const active = source ?? engine;
    if (busyRef.current || !active) return;
    const before = active.snapshot();
    const over = before.status === 'over';
    const closingSide = over ? active.nextClosingSide() : null;
    const openingSide = over ? null : active.nextOpeningSide();
    if (over && !closingSide) return;
    const t = getTournament(id);
    if (!t) return;
    if (!over) {
      const liveCalls = before.callCount;
      const savedCalls = t.games.reduce(
        (sum, game) => sum + (game.id === t.currentGameId ? 0 : game.calls),
        0,
      );
      const total = savedCalls + liveCalls;
      const cap = getSettings().costCap;
      if (t.callBudget > 0 && !budgetBypass && total >= t.callBudget) {
        active.pause();
        pauseTournament();
        setSnap(active.snapshot());
        setLimit('budget');
        return;
      }
      if (cap > 0 && !capBypass && liveCalls >= cap) {
        active.pause();
        pauseTournament();
        setSnap(active.snapshot());
        setLimit('cap');
        return;
      }
    }
    const side: Side = over ? (closingSide as Side) : openingSide ?? before.turn;
    busyRef.current = true;
    setBusy(true);
    if (!over) active.resume();
    try {
      const prepared = await prepareClient(active.botFor(side), rngRef.current);
      if (!prepared.ok) {
        active.pause();
        pauseTournament();
        setProblem(prepared.message);
        setSnap(active.snapshot());
        return;
      }
      if (over) {
        await active.playClosing(prepared.client);
      } else if (openingSide) {
        await active.playOpening(prepared.client);
      } else {
        const result = await active.playTurn(prepared.client);
        if (result.fatal) {
          active.pause();
          pauseTournament();
          setProblem(result.fatal);
        }
      }
      setSnap(active.snapshot());
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [engine, id, budgetBypass, capBypass, pauseTournament]);

  // Save the unfinished tournament game after every move and line.
  useEffect(() => {
    if (!engine || !tournament || !snap || snap.status === 'over') return;
    const gameId = tournament.currentGameId;
    if (!gameId) return;
    const game = tournament.games.find((item) => item.id === gameId);
    if (!game) return;
    const white = engine.botFor('w');
    const black = engine.botFor('b');
    const state: EngineState = { ...engine.exportState(), orientation: flipped ? 'b' : undefined };
    savePausedGame({
      id: gameId,
      kind: 'tournament',
      savedAt: Date.now(),
      startedAt: startedAtRef.current,
      whiteName: white.persona.name,
      blackName: black.persona.name,
      whiteId: white.id,
      blackId: black.id,
      moves: snap.moves.length,
      elapsedMs: Math.max(0, Date.now() - startedAtRef.current),
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      round: game.round,
      auto: mode === 'auto' && tournament.status === 'running',
      state,
    });
  }, [engine, tournament, snap, mode, flipped]);

  // The auto loop: start the next game, or make the next step.
  useEffect(() => {
    if (!tournament || tournament.status !== 'running' || mode !== 'auto' || busy) return;
    if (problem || limit) return;
    if (!engine) {
      const timer = setTimeout(() => {
        startNextGame();
      }, 260);
      return () => clearTimeout(timer);
    }
    if (snap && snap.status === 'over') {
      if (!snap.closingDone) {
        const timer = setTimeout(() => {
          void stepOnce();
        }, 240);
        return () => clearTimeout(timer);
      }
      return;
    }
    const timer = setTimeout(() => {
      void stepOnce();
    }, speedMs);
    return () => clearTimeout(timer);
  }, [tournament, mode, busy, problem, limit, engine, snap, speedMs, stepOnce, startNextGame]);

  // When a game is fully over (with its closing words), record it and move on.
  useEffect(() => {
    if (!engine || !tournament || !snap || snap.status !== 'over' || !snap.closingDone) return;
    if (finalizingRef.current) return;
    finalizingRef.current = true;
    const finishedEngine = engine;
    const finishedSnap = snap;
    void (async () => {
      try {
        const t = getTournament(id);
        if (!t || !t.currentGameId) return;
        const gameId = t.currentGameId;
        const game = t.games.find((item) => item.id === gameId);
        if (!game) return;
        const resultText = finishedSnap.result ?? 'Game over.';
        const record = recordGameResult({
          whiteId: game.whiteId,
          blackId: game.blackId,
          winner: finishedSnap.winner,
          result: resultText,
          tournamentId: t.id,
          tournamentName: t.name,
        });
        const updated = recordTournamentGame(t, gameId, {
          winner: finishedSnap.winner,
          result: resultText,
          calls: finishedSnap.callCount,
          elo: record
            ? {
                whiteBefore: record.whiteBefore,
                blackBefore: record.blackBefore,
                whiteAfter: record.whiteAfter,
                blackAfter: record.blackAfter,
              }
            : null,
        });

        const white = finishedEngine.botFor('w');
        const black = finishedEngine.botFor('b');
        const closing = finishedSnap.conversation.filter((line) => line.phase === 'closing');
        const closingW = closing.filter((line) => line.side === 'w').slice(-1)[0]?.text;
        const closingB = closing.filter((line) => line.side === 'b').slice(-1)[0]?.text;
        const fallback = postGameTalk(
          white,
          black,
          { winner: finishedSnap.winner },
          finishedSnap.moves.length,
          finishedSnap.moods,
        );
        setArchive({
          startedAt: startedAtRef.current,
          savedAt: Date.now(),
          status: finishedSnap.status,
          result: finishedSnap.result,
          winner: finishedSnap.winner,
          resigned: finishedSnap.resigned,
          fen: finishedSnap.fen,
          callCount: finishedSnap.callCount,
          speedMs: finishedSnap.speedMs,
          moves: finishedSnap.moves,
          bots: { white, black },
          postGame: { w: closingW ?? fallback.w, b: closingB ?? fallback.b },
          conversation: finishedSnap.conversation,
          elo: record
            ? {
                whiteBefore: record.whiteBefore,
                blackBefore: record.blackBefore,
                whiteAfter: record.whiteAfter,
                blackAfter: record.blackAfter,
              }
            : null,
          tournamentName: t.name,
        });

        deletePausedGame(gameId);
        upsertTournament(updated);
        setEngine(null);
        setSnap(null);
        setLimit(null);
        setNote(`${game.whiteName} vs ${game.blackName}: ${resultText}`);

        if (updated.status === 'over' && updated.championId && getSettings().profileUpdates) {
          const champion = getMind(updated.championId);
          if (champion) {
            const result = await selfUpdateProfile(
              { ...champion, side: 'w' },
              {
                outcome: 'win',
                opponentName: 'the field',
                result: `${champion.persona.name} wins ${updated.name}.`,
                moves: finishedSnap.moves.length,
                tournamentName: updated.name,
              },
            );
            updateMind(champion.id, { profile: result.profile });
          }
        }
      } finally {
        finalizingRef.current = false;
      }
    })();
  }, [engine, tournament, snap, id]);

  if (!tournament) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>This tournament is gone</Text>
          <Text style={styles.missingText}>It may have been deleted from the Tournaments tab.</Text>
          <Button label="Back to tournaments" variant="primary" onPress={() => router.replace('/tournaments')} />
        </View>
      </SafeAreaView>
    );
  }

  const status = tournament.status;
  const over = status === 'over';
  const totalGames =
    tournament.format === 'knockout'
      ? Math.max(1, tournament.players.length - 1)
      : tournament.games.length;
  const totalCalls =
    tournament.games.reduce(
      (sum, game) => sum + (game.id === tournament.currentGameId ? 0 : game.calls),
      0,
    ) + (snap?.callCount ?? 0);
  const doneGames = tournament.games.filter((game) => game.status === 'over').length;
  const currentGame = tournament.games.find((game) => game.id === tournament.currentGameId) ?? null;
  const championName = tournament.championId
    ? tournament.players.find((player) => player.id === tournament.championId)?.name ?? 'Champion'
    : null;
  const champion = tournament.championId ? getMind(tournament.championId) : null;

  const elos: Record<string, number> = {};
  for (const player of tournament.players) {
    elos[player.id] = getMind(player.id)?.elo ?? player.elo;
  }
  const rows = standings(tournament, elos);

  const whiteBot = engine?.botFor('w') ?? null;
  const blackBot = engine?.botFor('b') ?? null;
  const playing = status === 'running' && mode === 'auto';
  const hasWork = Boolean(snap && (snap.status !== 'over' || !snap.closingDone));

  const resumeRun = () => {
    const t = getTournament(id);
    if (!t || t.status === 'over') return;
    setProblem(null);
    setLimit(null);
    upsertTournament({ ...t, status: 'running', updatedAt: Date.now() });
    setMode('auto');
    if (engine) {
      engine.resume();
      setSnap(engine.snapshot());
    }
  };

  const onToggle = () => {
    const t = getTournament(id);
    if (!t || t.status === 'over') return;
    if (t.status === 'running' && mode === 'auto') {
      if (engine) {
        engine.pause();
        setSnap(engine.snapshot());
      }
      pauseTournament();
    } else {
      resumeRun();
    }
  };

  const onStep = async () => {
    if (busyRef.current || problem) return;
    let active: GameEngine | null = engine;
    if (!active) {
      setMode('step');
      active = startNextGame();
      if (!active) return;
    } else if (tournament.status === 'running' && mode === 'auto') {
      pauseTournament();
    }
    setMode('step');
    const gameId = getTournament(id)?.currentGameId ?? null;
    await stepOnce(active);
    // The game may have finished and been recorded while we waited.
    const after = getTournament(id);
    if (!after || !gameId || after.currentGameId !== gameId) return;
    active.pause();
    setSnap(active.snapshot());
  };

  const continuePastLimit = () => {
    setBudgetBypass(true);
    setCapBypass(true);
    setLimit(null);
    resumeRun();
  };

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
            {tournament.name}
          </Text>
          <Text style={styles.topMeta} numberOfLines={1}>
            {FORMAT_LABEL[tournament.format]} · {STATUS_LABEL[status]} · {doneGames} of{' '}
            {totalGames} games done
          </Text>
        </View>
      </View>

      <ScrollArea contentContainerStyle={[styles.content, wide && desktopPageStyle]}>
        {over ? (
          <Card style={[styles.championCard, { borderColor: colors.accent }]}>
            <View style={styles.championHead}>
              <View style={styles.trophyBig}>
                <Icon name="trophy" size={30} color={colors.accent} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.championLabel}>CHAMPION</Text>
                <Text style={styles.championName} numberOfLines={2}>
                  {championName ?? 'No champion'}
                </Text>
                {champion ? (
                  <Text style={styles.championMeta} numberOfLines={1}>
                    Elo {champion.elo ?? START_ELO} · {champion.record.wins}W {champion.record.draws}D{' '}
                    {champion.record.losses}L
                  </Text>
                ) : null}
              </View>
              {champion ? (
                <Pressable
                  onPress={() => router.push(`/mind?id=${champion.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open the profile of ${champion.persona.name}`}
                  style={styles.iconButton}
                >
                  <Icon name="profile" size={20} color={colors.text} />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.quoted}>
              “{champion?.profile.moodNote || `${championName ?? 'The champion'} takes the cup.`}”
            </Text>
            <View style={styles.rowButtons}>
              <Button
                label="Back to tournaments"
                variant="primary"
                onPress={() => router.replace('/tournaments')}
                style={styles.flex}
              />
              <Button
                label="New tournament"
                onPress={() => router.replace('/tournament?id=new')}
                style={styles.flex}
              />
            </View>
          </Card>
        ) : null}

        {!over && engine && snap && whiteBot && blackBot ? (
          <>
            <Card style={styles.liveCard}>
              <View style={styles.liveHead}>
                <Monogram avatar={whiteBot.avatar} name={whiteBot.persona.name} size={30} />
                <Text style={styles.liveName} numberOfLines={1}>
                  {whiteBot.persona.name}
                </Text>
                <Text style={styles.liveVs}>vs</Text>
                <Text style={styles.liveName} numberOfLines={1}>
                  {blackBot.persona.name}
                </Text>
                <Monogram avatar={blackBot.avatar} name={blackBot.persona.name} size={30} />
              </View>
              <Text style={styles.liveMeta} numberOfLines={1}>
                {currentGame
                  ? `Game ${tournament.games.indexOf(currentGame) + 1} of ${totalGames} · Round ${currentGame.round}`
                  : 'Next game'}
                {' · '}
                {snap.status === 'over'
                  ? snap.closingDone
                    ? 'Game over'
                    : 'Last words…'
                  : `${snap.turn === 'w' ? 'White' : 'Black'} to move · ${snap.moves.length} ${
                      snap.moves.length === 1 ? 'move' : 'moves'
                    }`}
              </Text>

              <View style={styles.boardWrap}>
                <View style={styles.boardRow}>
                  {showEval ? (
                    <EvalBar
                      fen={snap.fen}
                      height={boardSize}
                      orientation={flipped ? 'b' : 'w'}
                    />
                  ) : null}
                  <Board
                    fen={snap.fen}
                    size={boardSize}
                    lastMove={snap.lastMove}
                    checkSquare={snap.checkSquare}
                    moves={[]}
                    interactive={false}
                    orientation={flipped ? 'b' : 'w'}
                  />
                </View>
              </View>

              <ChatStrip
                lines={snap.conversation}
                bots={{
                  w: { name: whiteBot.persona.name, avatar: whiteBot.avatar },
                  b: { name: blackBot.persona.name, avatar: blackBot.avatar },
                }}
                onPress={() => undefined}
              />
            </Card>

            {problem ? (
              <Card style={[styles.problem, { borderColor: colors.danger }]}>
                <Text style={styles.problemTitle}>The tournament is paused</Text>
                <Text style={styles.problemText}>{problem}</Text>
                <View style={styles.rowButtons}>
                  <Button label="Open settings" size="sm" variant="primary" onPress={() => router.push('/settings')} />
                  <Button label="Try again" size="sm" onPress={resumeRun} />
                </View>
              </Card>
            ) : null}

            <Card>
              <View style={styles.controlRow}>
                <Button
                  label={playing ? 'Pause' : 'Start'}
                  icon={playing ? 'pause' : 'play'}
                  variant="primary"
                  onPress={onToggle}
                  style={styles.flex}
                />
                <Button
                  label="Step"
                  icon="step"
                  onPress={() => void onStep()}
                  disabled={!hasWork || busy || Boolean(problem)}
                  style={styles.flex}
                />
              </View>
              <View style={styles.chips}>
                {SPEEDS.map((speed) => (
                  <Chip
                    key={speed.ms}
                    label={speed.label}
                    small
                    active={speedMs === speed.ms}
                    onPress={() => setSpeedMs(speed.ms)}
                  />
                ))}
                <Chip
                  label={flipped ? 'Black view' : 'Flip'}
                  small
                  active={flipped}
                  onPress={() => setFlipped((value) => !value)}
                />
              </View>
              <Text style={styles.callsLine}>
                Calls used: {totalCalls}
                {tournament.callBudget > 0 ? ` of ${tournament.callBudget}` : ' · no budget cap'}.
                {busy ? ' One mind is thinking…' : ''}
              </Text>
            </Card>
          </>
        ) : !over ? (
          <Card style={styles.waitCard}>
            <Text style={styles.waitTitle}>
              {status === 'running' ? 'Getting the board ready…' : 'The tournament is paused'}
            </Text>
            <Text style={styles.waitText}>
              {status === 'running'
                ? 'The first game will start in a moment.'
                : 'Tap Start to play the next game, or Step to play it one call at a time.'}
            </Text>
            {status === 'paused' ? (
              <View style={styles.rowButtons}>
                <Button label="Start" icon="play" variant="primary" onPress={onToggle} style={styles.flex} />
                <Button label="Step" icon="step" onPress={() => void onStep()} disabled={busy || Boolean(problem)} style={styles.flex} />
              </View>
            ) : null}
            {problem ? <Text style={styles.problemText}>{problem}</Text> : null}
            <Text style={styles.callsLine}>
              Calls used: {totalCalls}
              {tournament.callBudget > 0 ? ` of ${tournament.callBudget}` : ' · no budget cap'}.
            </Text>
          </Card>
        ) : null}

        {note && !over ? <Text style={styles.note}>{note}</Text> : null}

        {tournament.format === 'roundRobin' ? (
          <Card>
            <SectionTitle>Standings</SectionTitle>
            <View style={styles.tableHead}>
              <Text style={[styles.th, styles.thName]}>Mind</Text>
              <Text style={styles.th}>P</Text>
              <Text style={styles.th}>W</Text>
              <Text style={styles.th}>D</Text>
              <Text style={styles.th}>L</Text>
              <Text style={styles.th}>Pts</Text>
              <Text style={styles.thElo}>Elo</Text>
            </View>
            {rows.map((row, index) => (
              <View key={row.mindId} style={[styles.tableRow, index === 0 && over && { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.tdName, styles.thName]} numberOfLines={1}>
                  {index + 1}. {row.name}
                </Text>
                <Text style={styles.td}>{row.played}</Text>
                <Text style={styles.td}>{row.wins}</Text>
                <Text style={styles.td}>{row.draws}</Text>
                <Text style={styles.td}>{row.losses}</Text>
                <Text style={[styles.td, styles.tdBold]}>{row.points}</Text>
                <Text style={[styles.td, styles.thElo]}>{row.elo}</Text>
              </View>
            ))}
          </Card>
        ) : (
          <Card>
            <SectionTitle>Bracket</SectionTitle>
            {tournament.bracket.map((round) => (
              <View key={round.round} style={styles.bracketRound}>
                <Text style={styles.fieldLabel}>Round {round.round}</Text>
                {round.entries.map((entry, index) => {
                  if (entry.kind === 'bye') {
                    const name = tournament.players.find((player) => player.id === entry.mindId)?.name ?? 'Mind';
                    return (
                      <View key={`bye-${entry.mindId}-${index}`} style={styles.bracketRow}>
                        <Text style={styles.bracketText} numberOfLines={1}>
                          {name}
                        </Text>
                        <Text style={styles.bracketBye}>bye</Text>
                      </View>
                    );
                  }
                  const game = tournament.games.find((item) => item.id === entry.gameId);
                  if (!game) return null;
                  return (
                    <View key={entry.gameId} style={styles.bracketRow}>
                      <Text style={styles.bracketText} numberOfLines={1}>
                        {game.whiteName} vs {game.blackName}
                      </Text>
                      <Text
                        style={[
                          styles.bracketMeta,
                          game.status === 'over' && { color: colors.success },
                        ]}
                        numberOfLines={1}
                      >
                        {game.status === 'over'
                          ? game.result ?? 'Done'
                          : game.status === 'playing'
                            ? 'Playing now'
                            : 'Next'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </Card>
        )}

        <Card>
          <SectionTitle>Games</SectionTitle>
          {tournament.games.map((game, index) => (
            <GameRow key={game.id} game={game} index={index} />
          ))}
          <Hint>
            Every finished game changes Elo. Paused tournaments and their live game are saved on
            this phone.
          </Hint>
        </Card>
      </ScrollArea>

      <Dialog
        visible={limit !== null}
        title={limit === 'budget' ? 'The call budget is reached' : 'The cost cap is reached'}
        onClose={() => setLimit(null)}
      >
        <Text style={styles.dialogText}>
          {limit === 'budget'
            ? `This tournament made ${totalCalls} model calls. The budget is ${tournament.callBudget}. Pause here, or continue and pay for more calls.`
            : `This game made ${snap?.callCount ?? 0} model calls. The cost cap is ${getSettings().costCap}. Pause here, or continue and pay for more calls.`}
        </Text>
        <View style={styles.rowButtons}>
          <Button label="Continue anyway" variant="primary" onPress={continuePastLimit} style={styles.flex} />
          <Button label="Stop here" onPress={() => setLimit(null)} style={styles.flex} />
        </View>
        <Button label="Open settings" variant="quiet" onPress={() => router.push('/settings')} />
      </Dialog>
    </SafeAreaView>
  );
}

function GameRow({ game, index }: { game: TournamentGame; index: number }) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const label =
    game.status === 'over'
      ? game.result ?? 'Done'
      : game.status === 'playing'
        ? 'Playing now'
        : 'Waiting';
  return (
    <View style={styles.gameRow}>
      <Text style={styles.gameIndex}>{index + 1}.</Text>
      <View style={styles.flex}>
        <Text style={styles.gameTitle} numberOfLines={1}>
          {game.whiteName} vs {game.blackName}
        </Text>
        <Text style={styles.gameMeta} numberOfLines={2}>
          Round {game.round} · {label}
          {game.calls > 0 ? ` · ${game.calls} ${game.calls === 1 ? 'call' : 'calls'}` : ''}
        </Text>
        {game.elo ? (
          <Text style={styles.gameMeta} numberOfLines={2}>
            {game.whiteName}: {formatEloChange(game.elo.whiteBefore, game.elo.whiteAfter)} ·{' '}
            {game.blackName}: {formatEloChange(game.elo.blackBefore, game.elo.blackAfter)}
          </Text>
        ) : null}
      </View>
      {game.status === 'over' ? (
        <Icon name="check" size={16} color={colors.success} />
      ) : game.status === 'playing' ? (
        <Text style={[styles.gameMeta, { color: colors.accent }]}>live</Text>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingHorizontal: S.lg,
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
    topTitles: { flex: 1, gap: 1 },
    topTitle: { ...TYPE.headline, color: colors.text },
    topMeta: { ...TYPE.caption, color: colors.textMuted },
    content: { paddingHorizontal: S.lg, paddingBottom: S.giant, gap: S.md },
    flex: { flex: 1 },
    fieldLabel: { ...TYPE.caption, color: colors.textFaint, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.7 },
    note: { ...TYPE.caption, color: colors.success },
    warn: { ...TYPE.caption, lineHeight: 16 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text, textAlign: 'center' },
    missingText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
    pickRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      padding: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
    },
    pickRowActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    pickBody: { flex: 1, gap: 2 },
    pickName: { ...TYPE.label, color: colors.text },
    pickMeta: { ...TYPE.caption, color: colors.textMuted },
    championCard: { gap: S.sm, borderWidth: 2 },
    championHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    trophyBig: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    championLabel: { ...TYPE.caption, color: colors.accent, fontWeight: '800', letterSpacing: 1.2, fontSize: 10 },
    championName: { ...TYPE.title, color: colors.text },
    championMeta: { ...TYPE.caption, color: colors.textMuted },
    quoted: { ...TYPE.body, color: colors.textMuted, fontStyle: 'italic', fontSize: 14 },
    rowButtons: { flexDirection: 'row', gap: S.sm },
    liveCard: { gap: S.sm },
    liveHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    liveName: { ...TYPE.label, color: colors.text, flex: 1, textAlign: 'center' },
    liveVs: { ...TYPE.caption, color: colors.textFaint, fontWeight: '800', fontSize: 10 },
    liveMeta: { ...TYPE.caption, color: colors.textMuted, textAlign: 'center' },
    boardWrap: { alignItems: 'center', paddingVertical: S.xs },
    boardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    problem: { borderColor: colors.danger, gap: S.sm },
    problemTitle: { ...TYPE.label, color: colors.danger, fontWeight: '700' },
    problemText: { ...TYPE.body, color: colors.text, fontSize: 14 },
    controlRow: { flexDirection: 'row', gap: S.sm },
    callsLine: { ...TYPE.caption, color: colors.textMuted },
    waitCard: { gap: S.sm },
    waitTitle: { ...TYPE.headline, color: colors.text },
    waitText: { ...TYPE.body, color: colors.textMuted, fontSize: 14 },
    tableHead: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.line },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 7,
      paddingHorizontal: 4,
      borderRadius: R.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    th: { ...TYPE.caption, color: colors.textFaint, fontWeight: '700', width: 24, textAlign: 'center', fontSize: 10 },
    thName: { flex: 1, textAlign: 'left', width: undefined },
    thElo: { width: 38, textAlign: 'right', ...TYPE.caption, color: colors.textFaint, fontWeight: '700', fontSize: 10 },
    td: { ...TYPE.caption, color: colors.textMuted, width: 24, textAlign: 'center' },
    tdBold: { color: colors.text, fontWeight: '800' },
    tdName: { ...TYPE.caption, color: colors.text, fontWeight: '600' },
    bracketRound: { gap: 4 },
    bracketRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: S.sm,
      paddingVertical: 7,
      paddingHorizontal: S.sm,
      borderRadius: R.sm,
      backgroundColor: colors.surfaceRaised,
    },
    bracketText: { ...TYPE.caption, color: colors.text, fontWeight: '600', flex: 1 },
    bracketMeta: { ...TYPE.caption, color: colors.textMuted, maxWidth: '50%' },
    bracketBye: { ...TYPE.caption, color: colors.textFaint },
    gameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingVertical: 7,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    gameIndex: { ...TYPE.caption, color: colors.textFaint, width: 20 },
    gameTitle: { ...TYPE.caption, color: colors.text, fontWeight: '700' },
    gameMeta: { ...TYPE.caption, color: colors.textMuted, fontSize: 11 },
    dialogText: { ...TYPE.body, color: colors.textMuted },
  });
