import { boardFromFen, PIECE_VALUES } from './chessView';

/**
 * A small, fast, local chess evaluator for the eval bar.
 * It runs on the phone with no network. Material plus piece-square tables.
 * Score is in pawns from White's point of view: +1.0 means White is a pawn up.
 */

// Piece-square tables, from White's side. Row 0 is rank 8, file 0 is a-file.
const PST_PAWN = [
  0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
  0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
  0.1, 0.1, 0.2, 0.3, 0.3, 0.2, 0.1, 0.1,
  0.05, 0.05, 0.1, 0.25, 0.25, 0.1, 0.05, 0.05,
  0.0, 0.0, 0.0, 0.2, 0.2, 0.0, 0.0, 0.0,
  0.05, -0.05, -0.1, 0.0, 0.0, -0.1, -0.05, 0.05,
  0.05, 0.1, 0.1, -0.2, -0.2, 0.1, 0.1, 0.05,
  0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
];

const PST_KNIGHT = [
  -0.5, -0.4, -0.3, -0.3, -0.3, -0.3, -0.4, -0.5,
  -0.4, -0.2, 0.0, 0.0, 0.0, 0.0, -0.2, -0.4,
  -0.3, 0.0, 0.1, 0.15, 0.15, 0.1, 0.0, -0.3,
  -0.3, 0.05, 0.15, 0.2, 0.2, 0.15, 0.05, -0.3,
  -0.3, 0.0, 0.15, 0.2, 0.2, 0.15, 0.0, -0.3,
  -0.3, 0.05, 0.1, 0.15, 0.15, 0.1, 0.05, -0.3,
  -0.4, -0.2, 0.0, 0.05, 0.05, 0.0, -0.2, -0.4,
  -0.5, -0.4, -0.3, -0.3, -0.3, -0.3, -0.4, -0.5,
];

const PST_BISHOP = [
  -0.2, -0.1, -0.1, -0.1, -0.1, -0.1, -0.1, -0.2,
  -0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.1,
  -0.1, 0.0, 0.05, 0.1, 0.1, 0.05, 0.0, -0.1,
  -0.1, 0.05, 0.05, 0.1, 0.1, 0.05, 0.05, -0.1,
  -0.1, 0.0, 0.1, 0.1, 0.1, 0.1, 0.0, -0.1,
  -0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, -0.1,
  -0.1, 0.05, 0.0, 0.0, 0.0, 0.0, 0.05, -0.1,
  -0.2, -0.1, -0.1, -0.1, -0.1, -0.1, -0.1, -0.2,
];

const PST_ROOK = [
  0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
  0.1, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.1,
  -0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.05,
  -0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.05,
  -0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.05,
  -0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.05,
  -0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.05,
  0.0, 0.0, 0.0, 0.05, 0.05, 0.0, 0.0, 0.0,
];

const PST_QUEEN = [
  -0.2, -0.1, -0.1, -0.05, -0.05, -0.1, -0.1, -0.2,
  -0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.1,
  -0.1, 0.0, 0.05, 0.05, 0.05, 0.05, 0.0, -0.1,
  -0.05, 0.0, 0.05, 0.05, 0.05, 0.05, 0.0, -0.05,
  0.0, 0.0, 0.05, 0.05, 0.05, 0.05, 0.0, -0.05,
  -0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.0, -0.1,
  -0.1, 0.0, 0.05, 0.0, 0.0, 0.0, 0.0, -0.1,
  -0.2, -0.1, -0.1, -0.05, -0.05, -0.1, -0.1, -0.2,
];

const PST_KING = [
  -0.3, -0.4, -0.4, -0.5, -0.5, -0.4, -0.4, -0.3,
  -0.3, -0.4, -0.4, -0.5, -0.5, -0.4, -0.4, -0.3,
  -0.3, -0.4, -0.4, -0.5, -0.5, -0.4, -0.4, -0.3,
  -0.3, -0.4, -0.4, -0.5, -0.5, -0.4, -0.4, -0.3,
  -0.2, -0.3, -0.3, -0.4, -0.4, -0.3, -0.3, -0.2,
  -0.1, -0.2, -0.2, -0.2, -0.2, -0.2, -0.2, -0.1,
  0.2, 0.2, 0.0, 0.0, 0.0, 0.0, 0.2, 0.2,
  0.2, 0.3, 0.1, 0.0, 0.0, 0.1, 0.3, 0.2,
];

const PST: Record<string, number[]> = {
  p: PST_PAWN,
  n: PST_KNIGHT,
  b: PST_BISHOP,
  r: PST_ROOK,
  q: PST_QUEEN,
  k: PST_KING,
};

/** Static score in pawns from White's point of view. */
export function evaluateFen(fen: string): number {
  const board = boardFromFen(fen);
  let score = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[row]?.[file];
      if (!piece) continue;
      const table = PST[piece.type];
      const index = piece.color === 'w' ? row * 8 + file : (7 - row) * 8 + file;
      const value = (PIECE_VALUES[piece.type] ?? 0) + (table?.[index] ?? 0);
      score += piece.color === 'w' ? value : -value;
    }
  }
  return Math.round(score * 100) / 100;
}

/** True when the square is a dark square (a1 is dark, h1 is light). */
export function isDarkSquare(file: number, rank: number): boolean {
  return (file + rank) % 2 === 0;
}

/** Text for the eval bar, e.g. "+1.2", "0.0", "-3.4". */
export function formatEval(score: number): string {
  const clamped = Math.max(-20, Math.min(20, score));
  const rounded = Math.round(clamped * 10) / 10;
  if (rounded === 0) return '0.0';
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(1)}`;
}

/** How much of the bar is White: 0..1. Keeps a small slice for both sides. */
export function whiteBarFraction(score: number): number {
  const raw = 1 / (1 + Math.exp(-score * 0.55));
  return Math.min(0.94, Math.max(0.06, raw));
}

export interface EvalResult {
  /** Pawns, + favours White. */
  score: number;
  /** Text such as "+1.2". */
  text: string;
  /** 0..1 White share of the bar. */
  whiteFraction: number;
  /** Plain words for screen readers. */
  label: string;
}

export function evalPosition(fen: string): EvalResult {
  const score = evaluateFen(fen);
  const text = formatEval(score);
  let label: string;
  if (Math.abs(score) < 0.05) label = 'The evaluation is level.';
  else if (score > 0) label = `White is ahead by ${Math.abs(score).toFixed(1)} pawns.`;
  else label = `Black is ahead by ${Math.abs(score).toFixed(1)} pawns.`;
  return { score, text, whiteFraction: whiteBarFraction(score), label };
}
