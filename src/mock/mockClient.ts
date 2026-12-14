import { Chess } from 'chess.js';
import { PIECE_VALUES } from '../logic/chessView';
import type { ChatMessage, LegalMove, MoveClient, MoveRequest } from '../types/game';
import { MOCK_VOICES, voiceForArchetype, type MockVoice } from './voices';

const MATE = 1000;
const DEPTH_AFTER_ROOT = 1;

const CENTER = new Set(['c4', 'c5', 'd4', 'd5', 'e4', 'e5', 'f4', 'f5']);

/** Material from one side's point of view, with a little positional taste. */
function evaluate(chess: Chess, side: 'w' | 'b'): number {
  let score = 0;
  for (const row of chess.board()) {
    for (const square of row) {
      if (!square) continue;
      const sign = square.color === side ? 1 : -1;
      score += sign * (PIECE_VALUES[square.type] ?? 0);
      if (square.type !== 'k' && CENTER.has(square.square)) score += sign * 0.2;
      if (square.type === 'p') {
        const rank = Number(square.square[1]);
        const advance = square.color === 'w' ? rank - 2 : 7 - rank;
        score += sign * Math.max(0, advance) * 0.05;
      }
    }
  }
  return score;
}

/** Small search, enough that the demo bots take free pieces and see a recapture. */
function search(chess: Chess, depth: number, side: 'w' | 'b'): number {
  if (chess.isCheckmate()) return chess.turn() === side ? -MATE : MATE;
  if (chess.isGameOver()) return 0;
  if (depth <= 0) return evaluate(chess, side);

  const maximizing = chess.turn() === side;
  const moves = chess.moves({ verbose: true }) as unknown as {
    from: string;
    to: string;
    promotion?: string;
    captured?: string;
  }[];
  const ordered = [...moves].sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  let best = maximizing ? -Infinity : Infinity;
  for (const move of ordered) {
    chess.move({ from: move.from, to: move.to, promotion: move.promotion });
    const value = search(chess, depth - 1, side);
    chess.undo();
    if (maximizing ? value > best : value < best) best = value;
    if (best >= MATE) break;
  }
  return best;
}

function scoreRootMove(fen: string, move: LegalMove, risk: number, rng: () => number): number {
  const side = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const chess = new Chess(fen);
  chess.move({
    from: move.uci.slice(0, 2),
    to: move.uci.slice(2, 4),
    promotion: move.uci.length > 4 ? move.uci[4] : undefined,
  });
  const value = search(chess, DEPTH_AFTER_ROOT, side);
  // A bold bot likes checks and showy moves; the jitter keeps games varied.
  const flair = move.check ? risk * 0.2 : 0;
  return value + flair + rng() * 0.35;
}

/** Pick a real, reasonable move for the offline demo bots. */
export function chooseMockMove(
  fen: string,
  legal: readonly LegalMove[],
  risk: number,
  rng: () => number,
): LegalMove {
  const scored = legal.map((move) => ({ move, score: scoreRootMove(fen, move, risk, rng) }));
  scored.sort((a, b) => b.score - a.score);
  const topCount = risk >= 4 ? Math.min(4, scored.length) : 1;
  const index = Math.min(topCount - 1, Math.floor(rng() * topCount));
  return scored[index]?.move ?? legal[0];
}

function lineFor(
  voice: MockVoice,
  request: MoveRequest,
  move: LegalMove,
  materialDiff: number,
  rng: () => number,
): string {
  const pick = (lines: string[]): string =>
    lines.length === 0
      ? 'Next.'
      : lines[Math.min(lines.length - 1, Math.floor(rng() * lines.length))];

  if (request.tableTalk.length === 0 && !move.capture) return pick(voice.opening);
  if (move.san.includes('#')) return pick(voice.mate);
  if (move.capture) return pick(voice.capture);
  if (move.check) return pick(voice.check);
  if (materialDiff >= 2 && request.persona.risk >= 4 && rng() < 0.35) return pick(voice.taunt);
  if (materialDiff >= 3) return pick(voice.good);
  if (materialDiff <= -3) return pick(voice.bad);
  if (request.persona.risk >= 4 && rng() < 0.2) return pick(voice.taunt);
  return pick(voice.plain);
}

const FALLBACK_VOICE: MockVoice = {
  opening: ['Here we go.'],
  plain: ['Next.'],
  capture: ['Taken.'],
  check: ['Check.'],
  mate: ['Mate.'],
  good: ['I am ahead.'],
  bad: ['I am behind.'],
  taunt: ['Try harder.'],
  blunder: ['My mind slipped.'],
  fallback: ['I lost my train of thought.'],
  reasons: ['it seemed right'],
};

/**
 * Offline provider: no key, no network, real legal moves, in character.
 * It reads the same request the prompt was built from, and answers with the
 * same JSON shape a real model must answer with.
 */
export class MockClient implements MoveClient {
  readonly id: string;

  constructor(
    private readonly voiceId: string,
    private readonly rng: () => number = Math.random,
  ) {
    this.id = `mock:${voiceId}`;
  }

  async complete(messages: ChatMessage[], request: MoveRequest): Promise<string> {
    // The mock is offline, but the prompt was still built: keep the contract honest.
    if (messages.length < 2) throw new Error('The prompt was not built for this move.');
    const voice = MOCK_VOICES[this.voiceId] ?? MOCK_VOICES[voiceForArchetype(request.persona.archetype)] ?? FALLBACK_VOICE;
    const move = chooseMockMove(request.fen, request.legal, request.persona.risk, this.rng);
    const materialDiff = request.material.own - request.material.theirs;
    const say = lineFor(voice, request, move, materialDiff, this.rng);
    const reason = voice.reasons[Math.floor(this.rng() * voice.reasons.length)] ?? 'it seemed right';
    return JSON.stringify({ move: move.uci, say, mood: request.mood, reason });
  }
}
