import type { Bot, Side } from './bot';
import type { GameStatus, MoveRecord, TalkLine } from './game';

/** A finished or running game, kept so the log survives a restart. */
export interface GameArchive {
  startedAt: number;
  savedAt: number;
  status: GameStatus;
  result: string | null;
  winner: Side | null;
  resigned: Side | null;
  fen: string;
  callCount: number;
  speedMs: number;
  moves: MoveRecord[];
  bots: { white: Bot; black: Bot };
  /** One line from each bot after the game ended. */
  postGame: { w: string; b: string } | null;
  /** The whole conversation, if the app recorded one. */
  conversation?: TalkLine[];
  /** Elo change for this game, shown on the result card and in the log. */
  elo?: {
    whiteBefore: number;
    blackBefore: number;
    whiteAfter: number;
    blackAfter: number;
  } | null;
  /** Tournament game tag, if this game was part of a tournament. */
  tournamentName?: string | null;
}

/** One finished game in the local history. Used for Elo, rivalries and recent games. */
export interface GameSummary {
  id: string;
  at: number;
  whiteId: string;
  blackId: string;
  whiteName: string;
  blackName: string;
  winner: Side | null;
  result: string;
  whiteEloBefore: number;
  blackEloBefore: number;
  whiteEloAfter: number;
  blackEloAfter: number;
  tournamentId?: string | null;
  tournamentName?: string | null;
}
