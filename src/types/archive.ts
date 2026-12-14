import type { Bot, Side } from './bot';
import type { GameStatus, MoveRecord } from './game';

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
}
