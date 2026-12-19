import type { Side } from '../types/bot';
import type {
  KnockoutEntry,
  KnockoutRound,
  Tournament,
  TournamentFormat,
  TournamentGame,
  TournamentPlayer,
} from '../types/tournament';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;

export interface NewTournamentInput {
  name: string;
  format: TournamentFormat;
  players: TournamentPlayer[];
  callBudget?: number;
}

let seq = 0;

export function newTournamentId(): string {
  seq += 1;
  return `tour-${Date.now().toString(36)}-${seq.toString(36)}-${Math.floor(Math.random() * 1296).toString(36)}`;
}

function newGameId(tournamentId: string, round: number, index: number): string {
  return `${tournamentId}-r${round}-g${index + 1}`;
}

/** Standard bracket seed order for a power-of-two bracket: 1 v 8, 4 v 5, 2 v 7, 3 v 6. */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const total = order.length * 2;
    const next: number[] = [];
    for (const seed of order) {
      next.push(seed);
      next.push(total + 1 - seed);
    }
    order = next;
  }
  return order;
}

/** Round robin pairings with the circle method. Each pair plays once. */
export function roundRobinPairs(count: number): { whiteIndex: number; blackIndex: number }[] {
  const players = Array.from({ length: count }, (_, index) => index);
  if (players.length % 2 === 1) players.push(-1);
  const n = players.length;
  const rounds = n - 1;
  const half = n / 2;
  const pairs: { whiteIndex: number; blackIndex: number }[] = [];
  const whiteCount = new Array<number>(count).fill(0);
  let arrangement = [...players];
  for (let round = 0; round < rounds; round += 1) {
    for (let i = 0; i < half; i += 1) {
      const a = arrangement[i];
      const b = arrangement[n - 1 - i];
      if (a === -1 || b === -1) continue;
      // Give White to the side with fewer White games so far.
      const aWhite = whiteCount[a] ?? 0;
      const bWhite = whiteCount[b] ?? 0;
      const whiteFirst = aWhite < bWhite || (aWhite === bWhite && round % 2 === 0);
      whiteCount[whiteFirst ? a : b] = (whiteCount[whiteFirst ? a : b] ?? 0) + 1;
      pairs.push(
        whiteFirst ? { whiteIndex: a, blackIndex: b } : { whiteIndex: b, blackIndex: a },
      );
    }
    // Rotate all but the first player.
    arrangement = [arrangement[0], arrangement[n - 1], ...arrangement.slice(1, n - 1)];
  }
  return pairs;
}

/** Build a new tournament. Returns null when the input is not valid. */
export function createTournament(input: NewTournamentInput): Tournament | null {
  const players = input.players.slice(0, MAX_PLAYERS);
  if (players.length < MIN_PLAYERS) return null;
  if (new Set(players.map((player) => player.id)).size !== players.length) return null;

  const id = newTournamentId();
  const now = Date.now();
  const games: TournamentGame[] = [];
  const bracket: KnockoutRound[] = [];

  const addGame = (round: number, index: number, white: TournamentPlayer, black: TournamentPlayer): string => {
    const gameId = newGameId(id, round, index);
    games.push({
      id: gameId,
      round,
      whiteId: white.id,
      blackId: black.id,
      whiteName: white.name,
      blackName: black.name,
      status: 'pending',
      result: null,
      winner: null,
      calls: 0,
      elo: null,
    });
    return gameId;
  };

  if (input.format === 'roundRobin') {
    const pairs = roundRobinPairs(players.length);
    pairs.forEach((pair, index) => {
      const white = players[pair.whiteIndex];
      const black = players[pair.blackIndex];
      if (white && black) addGame(1, index, white, black);
    });
  } else {
    const seeded = [...players].sort((a, b) => b.elo - a.elo);
    let size = 2;
    while (size < seeded.length) size *= 2;
    const order = seedOrder(size);
    const slots: (TournamentPlayer | null)[] = order.map((seed) => seeded[seed - 1] ?? null);
    const entries: KnockoutEntry[] = [];
    let gameIndex = 0;
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i] ?? null;
      const b = slots[i + 1] ?? null;
      if (a && b) {
        const gameId = addGame(1, gameIndex, a, b);
        gameIndex += 1;
        entries.push({ kind: 'game', gameId });
      } else if (a) {
        entries.push({ kind: 'bye', mindId: a.id });
      } else if (b) {
        entries.push({ kind: 'bye', mindId: b.id });
      }
    }
    bracket.push({ round: 1, entries });
    // A bye-only bracket (2 players) is not possible: we require at least 3.
  }

  return {
    id,
    name: input.name.trim().slice(0, 48) || 'Two Minds Cup',
    format: input.format,
    createdAt: now,
    updatedAt: now,
    players,
    games,
    bracket,
    status: 'running',
    championId: null,
    callBudget:
      typeof input.callBudget === 'number' && Number.isFinite(input.callBudget)
        ? Math.max(0, Math.round(input.callBudget))
        : 0,
    currentGameId: null,
  };
}

/** The next game to play, or null when the current stage is done. */
export function pendingGame(tournament: Tournament): TournamentGame | null {
  const playing = tournament.games.find((game) => game.status === 'playing');
  if (playing) return playing;
  const pending = tournament.games.find((game) => game.status === 'pending');
  return pending ?? null;
}

export function allGamesDone(tournament: Tournament): boolean {
  return tournament.games.every((game) => game.status === 'over');
}

/** Total model calls used by a tournament so far, including the live game's calls. */
export function tournamentCalls(tournament: Tournament, liveCalls = 0): number {
  const saved = tournament.games.reduce((sum, game) => sum + (game.calls ?? 0), 0);
  return saved + liveCalls;
}

/**
 * Who goes through from a finished knockout game. A draw still sends one mind on:
 * the higher seed advances (higher Elo, then the order in the players list).
 * Without this a drawn knockout game leaves the bracket stuck with no champion.
 */
export function knockoutAdvancer(tournament: Tournament, game: TournamentGame): string | null {
  if (game.status !== 'over') return null;
  if (game.winner === 'w') return game.whiteId;
  if (game.winner === 'b') return game.blackId;
  const seeded = tournament.players
    .map((player, index) => ({ id: player.id, elo: player.elo, index }))
    .sort((a, b) => b.elo - a.elo || a.index - b.index);
  const rank = (id: string): number => {
    const found = seeded.findIndex((player) => player.id === id);
    return found === -1 ? Number.MAX_SAFE_INTEGER : found;
  };
  return rank(game.whiteId) <= rank(game.blackId) ? game.whiteId : game.blackId;
}

function winnerOfEntry(tournament: Tournament, entry: KnockoutEntry): string | null {
  if (entry.kind === 'bye') return entry.mindId;
  const game = tournament.games.find((item) => item.id === entry.gameId);
  if (!game) return null;
  return knockoutAdvancer(tournament, game);
}

/**
 * Advance a knockout bracket after a round completes.
 * Returns the new bracket, champion and games. Does not mutate the input.
 */
export function advanceKnockout(
  tournament: Tournament,
): { bracket: KnockoutRound[]; games: TournamentGame[]; championId: string | null } {
  let next = tournament;
  const games = tournament.games.map((game) => ({ ...game }));
  const bracket = tournament.bracket.map((round) => ({ round: round.round, entries: round.entries.map((e) => ({ ...e })) }));

  // Loop in case several rounds are already decided (for example short byes).
  for (let guard = 0; guard < 8; guard += 1) {
    if (bracket.length === 0) break;
    const current = bracket[bracket.length - 1];
    if (!current) break;
    const roundGames = current.entries
      .filter((entry): entry is { kind: 'game'; gameId: string } => entry.kind === 'game')
      .map((entry) => games.find((game) => game.id === entry.gameId))
      .filter((game): game is TournamentGame => Boolean(game));
    if (roundGames.some((game) => game.status !== 'over')) break;

    const advancing = current.entries
      .map((entry) => winnerOfEntry({ ...next, games }, entry))
      .filter((id): id is string => Boolean(id));

    if (advancing.length <= 1) {
      const championId = advancing[0] ?? null;
      return { bracket, games, championId };
    }

    const roundNumber = current.round + 1;
    const entries: KnockoutEntry[] = [];
    let gameIndex = 0;
    for (let i = 0; i < advancing.length; i += 2) {
      const aId = advancing[i];
      const bId = advancing[i + 1];
      const a = next.players.find((player) => player.id === aId) ?? null;
      const b = bId ? next.players.find((player) => player.id === bId) ?? null : null;
      if (a && b) {
        const gameId = newGameId(next.id, roundNumber, gameIndex);
        gameIndex += 1;
        games.push({
          id: gameId,
          round: roundNumber,
          whiteId: a.id,
          blackId: b.id,
          whiteName: a.name,
          blackName: b.name,
          status: 'pending',
          result: null,
          winner: null,
          calls: 0,
          elo: null,
        });
        entries.push({ kind: 'game', gameId });
      } else if (a) {
        entries.push({ kind: 'bye', mindId: a.id });
      }
    }
    bracket.push({ round: roundNumber, entries });
    next = { ...next, games };
  }

  return { bracket, games, championId: tournament.championId };
}

export interface StandingRow {
  mindId: string;
  name: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  elo: number;
  /** Tiny tiebreak number shown on the table (Sonneborn-style). */
  tiebreak: number;
}

/**
 * Each player's Elo after the tournament games played so far, taken from the
 * recorded game results. Falls back to the Elo the player started with.
 */
export function currentElos(tournament: Tournament): Record<string, number> {
  const elos: Record<string, number> = {};
  for (const player of tournament.players) elos[player.id] = player.elo;
  for (const game of tournament.games) {
    if (game.status !== 'over' || !game.elo) continue;
    if (game.whiteId in elos) elos[game.whiteId] = game.elo.whiteAfter;
    if (game.blackId in elos) elos[game.blackId] = game.elo.blackAfter;
  }
  return elos;
}

/** Round robin standings: points, then head-to-head, then Elo. */
export function standings(tournament: Tournament, elos: Record<string, number> = {}): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  for (const player of tournament.players) {
    rows.set(player.id, {
      mindId: player.id,
      name: player.name,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      elo: elos[player.id] ?? player.elo,
      tiebreak: 0,
    });
  }
  const opponents = new Map<string, string[]>();
  for (const game of tournament.games) {
    if (game.status !== 'over') continue;
    const white = rows.get(game.whiteId);
    const black = rows.get(game.blackId);
    if (!white || !black) continue;
    white.played += 1;
    black.played += 1;
    opponents.set(white.mindId, [...(opponents.get(white.mindId) ?? []), black.mindId]);
    opponents.set(black.mindId, [...(opponents.get(black.mindId) ?? []), white.mindId]);
    if (game.winner === null) {
      white.draws += 1;
      black.draws += 1;
      white.points += 0.5;
      black.points += 0.5;
    } else if (game.winner === 'w') {
      white.wins += 1;
      black.losses += 1;
      white.points += 1;
    } else {
      black.wins += 1;
      white.losses += 1;
      black.points += 1;
    }
  }
  // Tiny tiebreak: points scored by this mind's opponents.
  for (const row of rows.values()) {
    row.tiebreak = (opponents.get(row.mindId) ?? []).reduce(
      (sum, opponentId) => sum + (rows.get(opponentId)?.points ?? 0),
      0,
    );
  }
  const list = [...rows.values()];
  list.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    // Head-to-head between the two when they played.
    const direct = tournament.games.find(
      (game) =>
        game.status === 'over' &&
        ((game.whiteId === a.mindId && game.blackId === b.mindId) ||
          (game.whiteId === b.mindId && game.blackId === a.mindId)),
    );
    if (direct) {
      const aSide: Side = direct.whiteId === a.mindId ? 'w' : 'b';
      if (direct.winner === aSide) return -1;
      if (direct.winner) return 1;
    }
    if (b.tiebreak !== a.tiebreak) return b.tiebreak - a.tiebreak;
    return b.elo - a.elo;
  });
  return list;
}

/** Record one finished tournament game and advance the bracket or the champion. */
export function recordTournamentGame(
  tournament: Tournament,
  gameId: string,
  data: {
    winner: Side | null;
    result: string;
    calls: number;
    elo?: TournamentGame['elo'];
  },
): Tournament {
  const games = tournament.games.map((game) =>
    game.id === gameId
      ? {
          ...game,
          status: 'over' as const,
          winner: data.winner,
          result: data.result,
          calls: data.calls,
          elo: data.elo ?? game.elo ?? null,
        }
      : game,
  );
  const updated: Tournament = {
    ...tournament,
    games,
    currentGameId: null,
    updatedAt: Date.now(),
  };

  if (tournament.format === 'knockout') {
    const { bracket, games: bracketGames, championId } = advanceKnockout(updated);
    return {
      ...updated,
      bracket,
      games: bracketGames,
      championId,
      status: championId ? 'over' : updated.status,
    };
  }

  // Round robin: all games done -> the table leader is champion.
  if (allGamesDone(updated)) {
    const table = standings(updated, currentElos(updated));
    return { ...updated, championId: table[0]?.mindId ?? null, status: 'over' };
  }
  return updated;
}

/** Minimum calls a tournament will make: 4 per game (opening and closing) plus one per move. */
export function estimateMinimumCalls(tournament: Tournament): number {
  const total = tournament.games.length;
  return total * 4;
}
