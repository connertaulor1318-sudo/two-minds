import { Chess } from 'chess.js';

/** One legal move, as the board needs it for dots, rings and hand moves. */
export interface BoardMove {
  from: string;
  to: string;
  promotion: boolean;
  capture: boolean;
}

/** Every legal move for the side to move in this position. Never throws. */
export function legalBoardMoves(fen: string): BoardMove[] {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true }) as unknown as {
      from: string;
      to: string;
      promotion?: string;
      captured?: string;
    }[];
    return moves.map((move) => ({
      from: move.from,
      to: move.to,
      promotion: Boolean(move.promotion),
      capture: Boolean(move.captured),
    }));
  } catch {
    return [];
  }
}
