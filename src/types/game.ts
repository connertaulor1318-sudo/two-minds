import type { Bot, MindRecord, Mood, Side } from './bot';
import type { Persona } from './persona';
import type { CharacterProfile } from './profile';
import type { MoodState } from '../logic/mood';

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

/** One line of table talk between the two minds, or chat with a human player. */
export type TalkPhase = 'opening' | 'move' | 'closing' | 'chat' | 'reaction';

export interface TalkLine {
  id: string;
  side: Side;
  phase: TalkPhase;
  text: string;
  mood: Mood;
  /** Move number this line belongs to, if any. */
  ply: number | null;
  /** SAN of the move this line belongs to, if any. */
  san: string | null;
  /** Id of the line this one answers, if any. */
  replyTo: string | null;
  /** Set to "human" for a chat line the player typed. Persona lines leave it out. */
  speaker?: 'mind' | 'human';
}

/** What a persona reacts to after a human move or at the end of the game. */
export type ReactionKind = 'result' | 'check' | 'capture' | 'blunder' | 'material';

export interface ReactionTrigger {
  kind: ReactionKind;
  /** The side the persona plays. */
  side: Side;
  ply: number;
  san: string;
  /** Plain facts from the real board and eval, given to the model and used by fallbacks. */
  facts: string;
  /** Local eval in pawns, from the persona's point of view. */
  evalBefore: number;
  evalAfter: number;
  capturedValue: number;
  /** Set for a result reaction. */
  winner?: Side | null;
  result?: string | null;
}

/** What a mind can see about the opponent before it speaks or moves. */
export interface OpponentSummary {
  name: string;
  title: string;
  bio: string;
  chessStyle: string;
  temperament: string;
  elo: number;
  record: MindRecord;
  /** The other mind's mood right now. */
  mood: Mood;
}

/** A plain talk call: opening, closing, chat reply or reaction line. */
export interface TalkRequest {
  side: Side;
  kind: 'opening' | 'closing' | 'chat' | 'reaction';
  persona: Persona;
  profile: CharacterProfile;
  opponent: OpponentSummary;
  mood: Mood;
  temperature: number;
  conversation: TalkLine[];
  /** Short notes about the board or the result. */
  situation: string;
  retryNote?: string;
  /** The human player's chat message this reply answers. */
  humanMessage?: string;
  /** What the human just did on the board, for a reaction call. */
  trigger?: ReactionTrigger;
  /** True when the opponent is a human player instead of another mind. */
  human?: boolean;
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
  /** Table talk so far this game, newest last. Kept for older callers. */
  tableTalk: { name: string; say: string }[];
  /** The conversation so far, oldest first. */
  conversation: TalkLine[];
  /** Public facts about the opponent. */
  opponent?: OpponentSummary;
  opponentName?: string;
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
  /** Optional: a plain talk call (opening, closing, chat or reaction line). */
  talk?(messages: ChatMessage[], request: TalkRequest): Promise<string>;
  /** Optional: a plain text call with its own temperature, used for profiles. */
  completeText?(messages: ChatMessage[], temperature: number): Promise<string>;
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
  /** Every talk line this game, oldest first. */
  conversation: TalkLine[];
  /** True when the opening exchange is done (or talk is set to moves only). */
  openingDone: boolean;
  /** True when the closing exchange is done (or talk is set to moves only). */
  closingDone: boolean;
}

export interface TurnResult {
  done: boolean;
  record: MoveRecord | null;
  snapshot: GameSnapshot;
  error?: string;
  /** A problem the app cannot fix by retrying. The screen stops the game. */
  fatal?: string;
}

/** The full serializable state of one game, used for pause and resume. */
export interface EngineState {
  status: GameStatus;
  result: string | null;
  resigned: Side | null;
  winner: Side | null;
  callCount: number;
  speedMs: number;
  fullTalk: boolean;
  startedAt: number;
  /** Move records in order. Replaying their UCI moves rebuilds the exact FEN. */
  moves: MoveRecord[];
  moods: { w: MoodState; b: MoodState };
  conversation: TalkLine[];
  openingSpoken: Side[];
  closingSpoken: Side[];
  bots: { white: Bot; black: Bot };
  /** FEN at save time. Used as a check on restore. */
  fen: string;
  /** Side the human wants at the bottom, if any. */
  orientation?: Side;
  /** Set when a human plays one side; null or missing for mind vs mind games. */
  humanSide?: Side | null;
}

/** A game can be resumed exactly when this state is loaded. */
export interface EngineOptions {
  rng?: () => number;
  speedMs?: number;
  fullTalk?: boolean;
  startedAt?: number;
  state?: EngineState;
  /** Set when a human plays one side. */
  humanSide?: Side | null;
}
