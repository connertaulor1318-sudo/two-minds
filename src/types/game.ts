import type { Mood, Side } from './bot';
import type { Persona } from './persona';

/** What one model call is given. The prompt builder turns this into messages. */
export interface LegalMove {
  /** UCI, e.g. "e2e4" or "e7e8q". */
  uci: string;
  san: string;
  capture: boolean;
  check: boolean;
  promotion: boolean;
  /** Material points of the captured piece, 0 if it is not a capture. */
  capturedValue: number;
}

export interface MoveRequest {
  side: Side;
  ply: number;
  fen: string;
  mood: Mood;
  legal: LegalMove[];
  /** Material points own vs theirs, pawn = 1, queen = 9. */
  material: { own: number; theirs: number };
  /** Previous symbols in SAN, newest last, already trimmed to memoryPlies. */
  memory: string[];
  hintLevel: number;
  persona: Persona;
  temperature: number;
  /** Table talk so far this game, newest last. */
  tableTalk: { name: string; say: string }[];
  /** Set on the single retry: what was wrong with the first reply. */
  retryNote?: string;
}

/** The exact JSON shape one call must return. */
export interface ModelReply {
  move: string;
  say: string;
  mood: Mood;
  reason: string;
}

/** One message for a chat-shaped model call. */
export interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/**
 * A provider adapter. The engine builds the messages once and passes them in,
 * so a real model and the Mock provider get the same prompt.
 * `complete` returns raw text; the engine parses it.
 */
export interface MoveClient {
  id: string;
  complete(messages: ChatMessage[], request: MoveRequest): Promise<string>;
}

export type MoveSource = 'model' | 'retry' | 'blunder' | 'fallback' | 'resign' | 'manual';

export interface MoveRecord {
  ply: number;
  side: Side;
  uci: string;
  san: string;
  moodBefore: Mood;
  moodAfter: Mood;
  say: string;
  reason: string;
  source: MoveSource;
  calls: number;
  /** Material points of the piece taken by this move, 0 if none. */
  capturedValue: number;
  /** Material points, White then Black, after the move. */
  material: { w: number; b: number };
  /** True when the move was played from the model list, false for blunder/fallback/manual. */
  fromModel: boolean;
}

export type GameStatus = 'playing' | 'paused' | 'over';

export interface GameSnapshot {
  fen: string;
  turn: Side;
  status: GameStatus;
  result: string | null;
  isCheck: boolean;
  /** Square name of the king in check, if any. */
  checkSquare: string | null;
  lastMove: { from: string; to: string } | null;
  moves: MoveRecord[];
  /** Every legal move for the side to move. Feeds the board dots and Step mode. */
  legal: LegalMove[];
  material: { w: number; b: number };
  moods: { w: Mood; b: Mood };
  callCount: number;
  speedMs: number;
  /** Side to move that gives up, null while the game runs. */
  resigned: Side | null;
  /** Winning side, null for a draw or a running game. */
  winner: Side | null;
}

export interface TurnResult {
  done: boolean;
  record: MoveRecord | null;
  snapshot: GameSnapshot;
  error?: string;
  /** A problem the app cannot fix by retrying. The screen stops the game. */
  fatal?: string;
}
