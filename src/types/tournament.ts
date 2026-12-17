import type { Side } from './bot';

/** A tournament with 3 to 8 minds. Round robin or single-elimination knockout. */
export type TournamentFormat = 'roundRobin' | 'knockout';

export interface TournamentPlayer {
  id: string;
  name: string;
  elo: number;
}

export interface TournamentGame {
  id: string;
  round: number;
  whiteId: string;
  blackId: string;
  whiteName: string;
  blackName: string;
  status: 'pending' | 'playing' | 'over';
  result: string | null;
  winner: Side | null;
  calls: number;
  elo?: {
    whiteBefore: number;
    blackBefore: number;
    whiteAfter: number;
    blackAfter: number;
  } | null;
}

export type KnockoutEntry =
  | { kind: 'game'; gameId: string }
  | { kind: 'bye'; mindId: string };

export interface KnockoutRound {
  round: number;
  entries: KnockoutEntry[];
}

export interface Tournament {
  id: string;
  name: string;
  format: TournamentFormat;
  createdAt: number;
  updatedAt: number;
  players: TournamentPlayer[];
  games: TournamentGame[];
  /** Only for knockout: the bracket, round by round. */
  bracket: KnockoutRound[];
  status: 'running' | 'paused' | 'over';
  championId: string | null;
  /** Pause after this many calls in the whole tournament. 0 means no cap. */
  callBudget: number;
  /** The game being played now, if any. Its live state lives in the paused store. */
  currentGameId: string | null;
}

export interface OngoingGame {
  id: string;
  kind: 'table' | 'tournament' | 'persona';
  savedAt: number;
  startedAt: number;
  whiteName: string;
  blackName: string;
  whiteId: string;
  blackId: string;
  moves: number;
  elapsedMs: number;
  tournamentId?: string | null;
  tournamentName?: string | null;
  round?: number | null;
  auto: boolean;
}
