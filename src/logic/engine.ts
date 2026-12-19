import { Chess } from 'chess.js';
import type { Bot, Mood, Side } from '../types/bot';
import { otherSide } from '../types/bot';
import type {
  ChatMessage,
  EngineState,
  GameSnapshot,
  GameStatus,
  LegalMove,
  ModelReply,
  MoveClient,
  MoveRecord,
  MoveRequest,
  MoveSource,
  OpponentSummary,
  ReactionTrigger,
  TalkLine,
  TalkPhase,
  TalkRequest,
  TurnResult,
} from '../types/game';
import { buildMessages } from '../prompts/move';
import { buildTalkMessages, fallbackTalkLine, parseTalkLine } from '../prompts/talk';
import { PIECE_VALUES, isPawnPush, kingSquare, materialFromFen, splitUci } from './chessView';
import { effectiveBlunderChance, effectiveTemperature } from './difficulty';
import { advanceMood, createMoodState, looksLikeTaunt, type MoodEvent, type MoodState } from './mood';
import { parseMoveReply } from './reply';
import { ProviderError } from '../providers/errors';
import { blunderLine, fallbackLine, pickBlunderMove, pickFallbackMove, safeTalkLine } from './fallback';
import { createRng } from './random';
import { evaluateFen, formatEval } from './eval';
import { reactionFallbackLine } from './reaction';
import type { EngineOptions } from '../types/game';

export type { EngineOptions };

export interface BotsBySide {
  white: Bot;
  black: Bot;
}

export const BOARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function describeGame(chess: Chess): string {
  if (chess.isCheckmate()) {
    return `${chess.turn() === 'w' ? 'Black' : 'White'} wins by checkmate.`;
  }
  if (chess.isStalemate()) return 'Draw by stalemate.';
  if (chess.isInsufficientMaterial()) return 'Draw: not enough pieces to mate.';
  if (chess.isThreefoldRepetition()) return 'Draw by repetition.';
  if (chess.isDraw()) return 'Draw.';
  return 'Game over.';
}

export interface TableLine {
  ply: number;
  side: Side;
  name: string;
  say: string;
  mood: Mood;
  san: string;
}

export interface TalkTurnResult {
  line: TalkLine | null;
  calls: number;
  error?: string;
}

/**
 * The whole game, without React. One `playTurn` call makes one model call
 * (plus at most one retry) and applies exactly one legal move.
 * `playOpening` and `playClosing` make the two minds talk before and after the game.
 * `playManualMove` applies a move a person made by hand in Step mode.
 */
export class GameEngine {
  private chess = new Chess();
  private bots: BotsBySide;
  private moods: Record<Side, MoodState> = { w: createMoodState(), b: createMoodState() };
  private records: MoveRecord[] = [];
  private lines: TalkLine[] = [];
  private talkSeq = 1;
  private openingSpoken: Side[] = [];
  private closingSpoken: Side[] = [];
  private status: GameStatus = 'playing';
  private result: string | null = null;
  private resigned: Side | null = null;
  private winner: Side | null = null;
  private callCount = 0;
  private speedMs: number;
  private rng: () => number;
  private fullTalk: boolean;
  private startedAt: number;
  private orientation?: Side;
  private humanSide: Side | null;

  constructor(bots: BotsBySide, options: EngineOptions = {}) {
    this.bots = { white: { ...bots.white }, black: { ...bots.black } };
    this.rng = options.rng ?? createRng(Date.now());
    this.speedMs = options.speedMs ?? 900;
    this.fullTalk = options.fullTalk ?? true;
    this.startedAt = options.startedAt ?? Date.now();
    this.humanSide = options.humanSide ?? null;
    if (options.state) this.restore(options.state);
  }

  /** The side the human plays, or null for mind vs mind games. */
  get human(): Side | null {
    return this.humanSide;
  }

  botFor(side: Side): Bot {
    return side === 'w' ? this.bots.white : this.bots.black;
  }

  get isOver(): boolean {
    return this.status === 'over';
  }

  /** A call can change the status while an async model call is in flight. */
  private endedNow(): boolean {
    return this.status === 'over';
  }

  get callTotal(): number {
    return this.callCount;
  }

  setSpeed(speedMs: number): void {
    this.speedMs = Math.max(120, Math.round(speedMs));
  }

  pause(): void {
    if (this.status === 'playing') this.status = 'paused';
  }

  resume(): void {
    if (this.status === 'paused') this.status = 'playing';
  }

  resign(side: Side): void {
    if (this.status === 'over') return;
    this.status = 'over';
    this.resigned = side;
    this.winner = otherSide(side);
    const resignation = side === this.humanSide ? 'You resign' : `${this.botFor(side).persona.name} resigns`;
    const victory = this.winner === this.humanSide ? 'You win' : `${this.botFor(this.winner).persona.name} wins`;
    this.result = `${resignation}. ${victory}.`;
  }

  /** Table talk, oldest first. One line per move that had something said. */
  talk(): TableLine[] {
    return this.records.map((record) => ({
      ply: record.ply,
      side: record.side,
      name: this.botFor(record.side).persona.name,
      say: record.say,
      mood: record.moodAfter,
      san: record.san,
    }));
  }

  snapshot(): GameSnapshot {
    const last = this.records[this.records.length - 1] ?? null;
    const inCheck = this.chess.isCheck();
    const turn = this.chess.turn() as Side;
    return {
      fen: this.chess.fen(),
      turn,
      status: this.status,
      result: this.result,
      isCheck: inCheck,
      checkSquare: inCheck ? kingSquare(this.chess.fen(), turn) : null,
      lastMove: last ? { from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) } : null,
      moves: [...this.records],
      legal: this.legalMoves(),
      material: materialFromFen(this.chess.fen()),
      moods: { w: this.moods.w.mood, b: this.moods.b.mood },
      callCount: this.callCount,
      speedMs: this.speedMs,
      resigned: this.resigned,
      winner: this.winner,
      conversation: [...this.lines],
      openingDone:
        !this.fullTalk ||
        (this.humanSide
          ? this.openingSpoken.includes(otherSide(this.humanSide))
          : this.openingSpoken.includes('w') && this.openingSpoken.includes('b')),
      closingDone:
        !this.fullTalk ||
        this.humanSide !== null ||
        (this.closingSpoken.includes('w') && this.closingSpoken.includes('b')),
    };
  }

  /** All legal moves for the side to move, with the flags the prompt needs. */
  private legalMoves(): LegalMove[] {
    const moves = this.chess.moves({ verbose: true }) as unknown as {
      from: string;
      to: string;
      promotion?: string;
      san: string;
      captured?: string;
    }[];
    return moves.map((move) => ({
      uci: `${move.from}${move.to}${move.promotion ?? ''}`,
      san: move.san,
      capture: Boolean(move.captured),
      check: move.san.includes('+') || move.san.includes('#'),
      promotion: Boolean(move.promotion),
      capturedValue: move.captured ? PIECE_VALUES[move.captured] ?? 0 : 0,
    }));
  }

  private memoryFor(limit: number): string[] {
    const history = this.chess.history();
    const window = Math.max(0, Math.floor(limit));
    if (window >= history.length) return [...history];
    return history.slice(history.length - window);
  }

  private opponentSummary(side: Side): OpponentSummary {
    const opp = this.botFor(otherSide(side));
    if (otherSide(side) === this.humanSide) {
      return {
        name: 'The player',
        title: 'Human player',
        bio: '',
        chessStyle: '',
        temperament: '',
        elo: opp.elo ?? 1200,
        record: opp.record ?? { games: 0, wins: 0, losses: 0, draws: 0 },
        mood: 'calm',
      };
    }
    return {
      name: opp.persona.name || 'Unnamed mind',
      title: opp.profile?.title ?? '',
      bio: opp.profile?.bio ?? '',
      chessStyle: opp.persona.chessStyle ?? '',
      temperament: opp.persona.temperament ?? '',
      elo: opp.elo ?? 1200,
      record: opp.record ?? { games: 0, wins: 0, losses: 0, draws: 0 },
      mood: this.moods[otherSide(side)].mood,
    };
  }

  private buildRequest(side: Side, legal: LegalMove[], retryNote?: string): MoveRequest {
    const bot = this.botFor(side);
    const fen = this.chess.fen();
    const material = materialFromFen(fen);
    const mood = this.moods[side].mood;
    const opponent = this.opponentSummary(side);
    return {
      side,
      ply: this.chess.history().length + 1,
      fen,
      mood,
      legal,
      material: { own: material[side], theirs: material[otherSide(side)] },
      memory: this.memoryFor(bot.difficulty.memoryPlies),
      hintLevel: bot.difficulty.hintLevel,
      persona: bot.persona,
      temperature: effectiveTemperature(bot.difficulty, mood, bot.temperature),
      tableTalk: this.lines.slice(-6).map((line) => ({
        name: this.botFor(line.side).persona.name,
        say: line.text,
      })),
      conversation: this.lines.slice(-8),
      opponent,
      opponentName: opponent.name,
      retryNote,
    };
  }

  private buildTalkRequest(side: Side, kind: 'opening' | 'closing'): TalkRequest {
    const bot = this.botFor(side);
    const opponent = this.opponentSummary(side);
    const mood = this.moods[side].mood;
    let situation: string;
    if (kind === 'opening') {
      if (this.humanSide) {
        const ps = otherSide(this.humanSide);
        situation = `You play ${ps === 'w' ? 'White' : 'Black'} against a human player. No moves yet. You speak first.`;
      } else {
        const white = this.botFor('w');
        const black = this.botFor('b');
        situation = `White: ${white.persona.name} (Elo ${white.elo ?? 1200}) vs Black: ${black.persona.name} (Elo ${black.elo ?? 1200}). No moves yet. ${
          side === 'w' ? 'You speak first.' : `${white.persona.name} just spoke. Answer them.`
        }`;
      }
    } else {
      situation = `${this.result ?? 'Game over.'} ${this.records.length} moves were played. ${
        this.winner === side ? 'You won.' : this.winner ? 'You lost.' : 'It is a draw.'
      }`;
    }
    return {
      side,
      kind,
      persona: bot.persona,
      profile: bot.profile,
      opponent,
      mood,
      temperature: effectiveTemperature(bot.difficulty, mood, bot.temperature),
      conversation: kind === 'closing' ? this.lines.slice(-10) : [...this.lines],
      situation,
    };
  }

  /** The messages one turn sends. Built here, so every provider sees the same prompt. */
  messagesFor(request: MoveRequest): ChatMessage[] {
    return buildMessages(request, this.botFor(request.side).difficulty);
  }

  /** Which side still has to give its opening line, or null when the opening is done. */
  nextOpeningSide(): Side | null {
    if (!this.fullTalk) return null;
    if (this.humanSide) {
      const personaSide = otherSide(this.humanSide);
      return this.openingSpoken.includes(personaSide) ? null : personaSide;
    }
    if (!this.openingSpoken.includes('w')) return 'w';
    if (!this.openingSpoken.includes('b')) return 'b';
    return null;
  }

  /** Which side still has to give its closing line, or null when the closing is done. */
  nextClosingSide(): Side | null {
    if (!this.fullTalk) return null;
    if (this.status !== 'over') return null;
    // A human game ends with a result reaction in chat, not a closing talk turn.
    if (this.humanSide) return null;
    const order: Side[] = this.winner ? [otherSide(this.winner), this.winner] : ['w', 'b'];
    return order.find((side) => !this.closingSpoken.includes(side)) ?? null;
  }

  private pushLine(
    side: Side,
    phase: TalkPhase,
    text: string,
    mood: Mood,
    ply: number | null,
    san: string | null,
    speaker?: 'mind' | 'human',
  ): TalkLine {
    const previous = this.lines[this.lines.length - 1] ?? null;
    const line: TalkLine = {
      id: `t${this.talkSeq}`,
      side,
      phase,
      text: text.trim().slice(0, 260),
      mood,
      ply,
      san,
      replyTo: previous && previous.side !== side ? previous.id : null,
      ...(speaker === 'human' ? { speaker: 'human' as const } : {}),
    };
    this.talkSeq += 1;
    this.lines.push(line);
    return line;
  }

  /** Real board and eval facts for a chat reply or a reaction. */
  private boardSituation(side: Side): string {
    const fen = this.chess.fen();
    const material = materialFromFen(fen);
    const own = material[side];
    const theirs = material[otherSide(side)];
    const diff = own - theirs;
    const score = evaluateFen(fen) * (side === 'w' ? 1 : -1);
    const ply = this.chess.history().length;
    const last = this.records[this.records.length - 1];
    const result = this.result ? ` ${this.result}` : '';
    return `Move ${ply} played.${last ? ` Last move: ${last.san}.` : ''} FEN: ${fen}. Your material: ${own}, opponent: ${theirs} (${diff === 0 ? 'even' : diff > 0 ? `${diff} points up` : `${-diff} points down`}). Local evaluation for you: ${formatEval(score)} pawns.${result}`;
  }

  private buildChatRequest(
    side: Side,
    kind: 'chat' | 'reaction',
    extra: { humanMessage?: string; trigger?: ReactionTrigger },
  ): TalkRequest {
    const bot = this.botFor(side);
    const opponent = this.opponentSummary(side);
    const mood = this.moods[side].mood;
    return {
      side,
      kind,
      persona: bot.persona,
      profile: bot.profile,
      opponent,
      mood,
      temperature: effectiveTemperature(bot.difficulty, mood, bot.temperature),
      conversation: this.lines.slice(-10),
      situation: this.boardSituation(side),
      humanMessage: extra.humanMessage,
      trigger: extra.trigger,
      human: this.humanSide !== null,
    };
  }

  /** Opening line for the next side. One talk call, with a local fallback line. */
  async playOpening(client: MoveClient): Promise<TalkTurnResult> {
    const side = this.nextOpeningSide();
    if (!side) return { line: null, calls: 0 };
    return this.runTalk(client, side, 'opening');
  }

  /** Closing line for the next side. The loser speaks first, then the winner. */
  async playClosing(client: MoveClient): Promise<TalkTurnResult> {
    const side = this.nextClosingSide();
    if (!side) return { line: null, calls: 0 };
    return this.runTalk(client, side, 'closing');
  }

  private async runTalk(client: MoveClient, side: Side, kind: 'opening' | 'closing'): Promise<TalkTurnResult> {
    const request = this.buildTalkRequest(side, kind);
    let text = '';
    let calls = 0;
    let error: string | undefined;
    if (client.talk) {
      calls = 1;
      this.callCount += 1;
      try {
        const raw = await client.talk(buildTalkMessages(request), request);
        text = parseTalkLine(raw);
        if (!text) error = 'The model reply was empty.';
      } catch (err) {
        error = err instanceof Error ? err.message : 'The talk call failed.';
      }
    }
    if (!text) text = fallbackTalkLine(request);
    const line = this.pushLine(side, kind, text, request.mood, null, null);
    if (kind === 'opening') {
      if (!this.openingSpoken.includes(side)) this.openingSpoken.push(side);
    } else if (!this.closingSpoken.includes(side)) {
      this.closingSpoken.push(side);
    }
    return { line, calls, error };
  }

  /**
   * One call to the provider, parsed.
   * A provider error with a real cause (key, model, browser) is fatal: the game
   * stops with the message. Anything else is a soft error and gets a retry.
   */
  private async ask(
    client: MoveClient,
    request: MoveRequest,
  ): Promise<{ ok: true; reply: ModelReply } | { ok: false; error: string; fatal?: string }> {
    try {
      const raw = await client.complete(this.messagesFor(request), request);
      return parseMoveReply(raw, request.legal.map((move) => move.uci), request.mood);
    } catch (error) {
      if (error instanceof ProviderError) {
        return {
          ok: false,
          error: error.message,
          fatal: error.fatal ? error.message : undefined,
        };
      }
      const message = error instanceof Error ? error.message : 'The provider call failed.';
      return { ok: false, error: message };
    }
  }

  private applyUci(uci: string): { san: string; captured?: string } {
    const { from, to, promotion } = splitUci(uci);
    const result = this.chess.move({
      from,
      to,
      promotion,
    } as unknown as Parameters<Chess['move']>[0]);
    return result as unknown as { san: string; captured?: string };
  }

  /**
   * Apply one chosen legal move and record it, with the mood changes and the
   * end-of-game check. Shared by the model path and the hand-move path.
   */
  private commitMove(
    side: Side,
    chosen: LegalMove,
    legal: LegalMove[],
    fenBefore: string,
    meta: { say: string; reason: string; source: MoveSource; calls: number },
  ): TurnResult {
    const bot = this.botFor(side);
    const opponent = this.botFor(otherSide(side));
    const last = this.records[this.records.length - 1] ?? null;
    const moodBefore = this.moods[side].mood;

    const applied = this.applyUci(chosen.uci);
    const capturedValue = applied.captured ? PIECE_VALUES[applied.captured] ?? 0 : 0;
    const gaveCheck = this.chess.isCheck();
    const materialAfter = materialFromFen(this.chess.fen());
    const ply = this.chess.history().length;
    const ownDiff = materialAfter[side] - materialAfter[otherSide(side)];
    const missedCapture = capturedValue === 0 && legal.some((move) => move.capture);

    const moverEvent: MoodEvent = {
      ply,
      capturedValue,
      gaveCheck,
      isInCheck: false,
      lostValue: 0,
      missedCapture,
      materialDiff: ownDiff,
      taunted: last ? looksLikeTaunt(last.say, bot.persona.name) : false,
      quiet: capturedValue === 0 && !isPawnPush(chosen.uci, fenBefore),
    };
    this.moods[side] = advanceMood(this.moods[side], moverEvent);
    const moodAfter = this.moods[side].mood;

    const oppSide = otherSide(side);
    const oppEvent: MoodEvent = {
      ply,
      capturedValue: 0,
      gaveCheck: false,
      isInCheck: gaveCheck,
      lostValue: capturedValue,
      missedCapture: false,
      materialDiff: -ownDiff,
      taunted: looksLikeTaunt(meta.say, opponent.persona.name),
      quiet: false,
    };
    this.moods[oppSide] = advanceMood(this.moods[oppSide], oppEvent);

    const record: MoveRecord = {
      ply,
      side,
      uci: chosen.uci,
      san: applied.san,
      moodBefore,
      moodAfter,
      say: meta.say,
      reason: meta.reason,
      source: meta.source,
      calls: meta.calls,
      capturedValue,
      material: materialAfter,
      fromModel: meta.source === 'model' || meta.source === 'retry',
    };
    this.records.push(record);

    if (meta.say.trim().length > 0) {
      this.pushLine(side, 'move', meta.say, moodAfter, ply, applied.san);
    }

    if (this.chess.isGameOver()) {
      this.status = 'over';
      this.result = describeGame(this.chess);
      this.winner = this.chess.isCheckmate() ? otherSide(this.chess.turn() as Side) : null;
    }

    return { done: this.status === 'over', record, snapshot: this.snapshot() };
  }

  /**
   * Play one ply. Order of business:
   * model call -> one retry with the error -> legal fallback -> blunder roll -> apply.
   */
  async playTurn(client: MoveClient): Promise<TurnResult> {
    if (this.status === 'over') {
      return { done: true, record: null, snapshot: this.snapshot() };
    }

    const side = this.chess.turn() as Side;
    const bot = this.botFor(side);
    const legal = this.legalMoves();
    if (legal.length === 0) {
      this.status = 'over';
      this.result = describeGame(this.chess);
      return { done: true, record: null, snapshot: this.snapshot() };
    }

    const fenBefore = this.chess.fen();
    const moodBefore = this.moods[side].mood;
    const request = this.buildRequest(side, legal);

    let calls = 0;
    let reply: ModelReply | null = null;
    let source: MoveSource = 'model';
    let errorText: string | undefined;

    const first = await this.ask(client, request);
    calls += 1;
    this.callCount += 1;
    // The game can end while the model is thinking (for example a resignation).
    // Never put a move on the board after that.
    if (this.endedNow()) {
      return { done: true, record: null, snapshot: this.snapshot() };
    }
    if (first.ok) {
      reply = first.reply;
    } else if (first.fatal) {
      // A key, model or browser problem: stop here and say why.
      return {
        done: false,
        record: null,
        snapshot: this.snapshot(),
        error: first.error,
        fatal: first.fatal,
      };
    } else {
      errorText = first.error;
      const retry = await this.ask(client, { ...request, retryNote: first.error });
      calls += 1;
      this.callCount += 1;
      if (this.endedNow()) {
        return { done: true, record: null, snapshot: this.snapshot() };
      }
      if (retry.ok) {
        reply = retry.reply;
        source = 'retry';
      } else if (retry.fatal) {
        return {
          done: false,
          record: null,
          snapshot: this.snapshot(),
          error: retry.error,
          fatal: retry.fatal,
        };
      } else {
        errorText = `${first.error} / ${retry.error}`;
      }
    }

    let chosen: LegalMove | null = reply ? legal.find((move) => move.uci === reply?.move) ?? null : null;
    let say = reply?.say ?? '';
    let reason = reply?.reason ?? '';

    if (!chosen) {
      chosen = pickFallbackMove(legal, this.rng);
      source = 'fallback';
      say = fallbackLine(bot, this.rng);
      reason = 'fell back to a simple rule';
    }

    // Low discipline and a bad mood: the app overrides with a random legal move.
    if (source !== 'fallback' && chosen) {
      const chance = effectiveBlunderChance(bot.difficulty, moodBefore);
      if (this.rng() < chance) {
        const blundered = pickBlunderMove(legal, chosen.uci, this.rng);
        if (blundered) {
          chosen = blundered;
          source = 'blunder';
          say = blunderLine(bot, this.rng);
          reason = 'lost the thread';
        }
      }
    }

    // A reply that only narrated a chess plan was cleaned to an empty say.
    // Give the move one short, natural line instead of noise.
    if ((source === 'model' || source === 'retry') && say.trim().length === 0) {
      say = safeTalkLine(bot, this.rng);
    }

    if (!chosen) {
      // Cannot happen with at least one legal move, but the game must never stall.
      this.status = 'over';
      this.result = 'Game stopped: no legal move could be found.';
      return { done: true, record: null, snapshot: this.snapshot(), error: errorText };
    }

    const result = this.commitMove(side, chosen, legal, fenBefore, { say, reason, source, calls });
    return errorText ? { ...result, error: errorText } : result;
  }

  /**
   * Play one move by hand, for Step mode. The move must be legal for the side
   * to move. It makes no model call and is logged as played by hand.
   */
  playManualMove(uci: string): TurnResult {
    if (this.status === 'over') {
      return { done: true, record: null, snapshot: this.snapshot() };
    }
    const side = this.chess.turn() as Side;
    const legal = this.legalMoves();
    const chosen = legal.find((move) => move.uci === uci);
    if (!chosen) {
      return { done: false, record: null, snapshot: this.snapshot(), error: 'That move is not legal.' };
    }
    const fenBefore = this.chess.fen();
    return this.commitMove(side, chosen, legal, fenBefore, {
      say: '',
      reason: 'played by hand',
      source: 'manual',
      calls: 0,
    });
  }

  /**
   * Play one move for the human side. No model call. The move must be legal
   * and it must be the human's turn.
   */
  playHumanMove(uci: string): TurnResult {
    if (this.status === 'over') {
      return { done: true, record: null, snapshot: this.snapshot() };
    }
    if (!this.humanSide) {
      return { done: false, record: null, snapshot: this.snapshot(), error: 'This is not a human game.' };
    }
    if ((this.chess.turn() as Side) !== this.humanSide) {
      return { done: false, record: null, snapshot: this.snapshot(), error: 'It is not your turn.' };
    }
    return this.playManualMove(uci);
  }

  /** Add one chat line the human typed. Saved with the rest of the conversation. */
  pushHumanChat(text: string): TalkLine | null {
    if (!this.humanSide) return null;
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!clean) return null;
    const side = this.humanSide;
    const previous = this.lines[this.lines.length - 1] ?? null;
    const line: TalkLine = {
      id: `t${this.talkSeq}`,
      side,
      phase: 'chat',
      text: clean,
      mood: this.moods[side].mood,
      ply: this.chess.history().length || null,
      san: null,
      replyTo: previous && previous.side !== side ? previous.id : null,
      speaker: 'human',
    };
    this.talkSeq += 1;
    this.lines.push(line);
    return line;
  }

  private async runTextTalk(
    client: MoveClient | null,
    side: Side,
    kind: 'chat' | 'reaction',
    request: TalkRequest,
  ): Promise<TalkTurnResult> {
    let text = '';
    let calls = 0;
    let error: string | undefined;
    if (client?.talk) {
      calls = 1;
      this.callCount += 1;
      try {
        const raw = await client.talk(buildTalkMessages(request), request);
        text = parseTalkLine(raw);
        if (!text) error = 'The model reply was empty.';
      } catch (err) {
        error = err instanceof Error ? err.message : 'The talk call failed.';
      }
    }
    if (!text) text = fallbackTalkLine(request);
    const line = this.pushLine(side, kind, text, request.mood, this.chess.history().length || null, null);
    return { line, calls, error };
  }

  /** The persona answers the last chat line the human typed. One talk call at most. */
  async playChatReply(client: MoveClient | null): Promise<TalkTurnResult> {
    if (!this.humanSide) return { line: null, calls: 0 };
    const personaSide = otherSide(this.humanSide);
    const lastHuman = [...this.lines].reverse().find((line) => line.phase === 'chat' && line.speaker === 'human');
    const request = this.buildChatRequest(personaSide, 'chat', { humanMessage: lastHuman?.text ?? '' });
    return this.runTextTalk(client, personaSide, 'chat', request);
  }

  /** A short in-character reaction to a real event. One talk call at most. */
  async playReaction(client: MoveClient | null, trigger: ReactionTrigger): Promise<TalkTurnResult> {
    if (!this.humanSide) return { line: null, calls: 0 };
    const personaSide = otherSide(this.humanSide);
    const request = this.buildChatRequest(personaSide, 'reaction', { trigger });
    return this.runTextTalk(client, personaSide, 'reaction', request);
  }

  /** Count model calls made outside the engine (for example a profile self-update). */
  noteCalls(count: number): void {
    if (count > 0) this.callCount += Math.round(count);
  }

  setOrientation(side: Side | undefined): void {
    this.orientation = side;
  }

  /** Full serializable state. Restoring it gives the same board, moods and talk. */
  exportState(): EngineState {
    return {
      status: this.status,
      result: this.result,
      resigned: this.resigned,
      winner: this.winner,
      callCount: this.callCount,
      speedMs: this.speedMs,
      fullTalk: this.fullTalk,
      startedAt: this.startedAt,
      moves: this.records.map((record) => ({ ...record, material: { ...record.material } })),
      moods: { w: { ...this.moods.w }, b: { ...this.moods.b } },
      conversation: this.lines.map((line) => ({ ...line })),
      openingSpoken: [...this.openingSpoken],
      closingSpoken: [...this.closingSpoken],
      bots: {
        white: JSON.parse(JSON.stringify(this.bots.white)) as Bot,
        black: JSON.parse(JSON.stringify(this.bots.black)) as Bot,
      },
      fen: this.chess.fen(),
      orientation: this.orientation,
      humanSide: this.humanSide,
    };
  }

  /** Restore every field from a saved state. Moves are replayed to rebuild the board. */
  private restore(state: EngineState): void {
    this.chess = new Chess();
    const valid: MoveRecord[] = [];
    for (const record of state.moves) {
      try {
        if (record.uci.length >= 4) {
          this.applyUci(record.uci);
          valid.push({ ...record, material: { ...record.material } });
        }
      } catch {
        break;
      }
    }
    this.records = valid;
    this.moods = { w: { ...state.moods.w }, b: { ...state.moods.b } };
    this.lines = state.conversation.map((line) => ({ ...line }));
    this.openingSpoken = [...state.openingSpoken];
    this.closingSpoken = [...state.closingSpoken];
    this.status = state.status;
    this.result = state.result;
    this.resigned = state.resigned;
    this.winner = state.winner;
    this.callCount = state.callCount;
    this.speedMs = state.speedMs;
    this.fullTalk = state.fullTalk;
    this.startedAt = state.startedAt;
    this.orientation = state.orientation;
    this.humanSide = state.humanSide ?? null;
    this.talkSeq = this.lines.length + 1;
  }

  /** Build an engine from a saved state. */
  static fromState(
    state: EngineState,
    options: { rng?: () => number; speedMs?: number; fullTalk?: boolean; humanSide?: Side | null } = {},
  ): GameEngine {
    return new GameEngine(state.bots, {
      rng: options.rng,
      speedMs: options.speedMs ?? state.speedMs,
      fullTalk: options.fullTalk ?? state.fullTalk,
      startedAt: state.startedAt,
      state,
      humanSide: options.humanSide ?? state.humanSide ?? null,
    });
  }
}
