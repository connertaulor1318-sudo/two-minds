/** Small, pure helpers around the board state. Safe to unit test. */

export const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PieceColor = 'w' | 'b';

export interface BoardPiece {
  type: PieceType;
  color: PieceColor;
}

export type BoardSquare = BoardPiece | null;

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

/** Square name from 0-based file and rank, where rank 0 is rank 8 (top row). */
export function squareName(fileIndex: number, rowIndex: number): string {
  return `${FILES[fileIndex]}${8 - rowIndex}`;
}

/** Parse the board part of a FEN into 8 rows of 8 squares, top row first. */
export function boardFromFen(fen: string): BoardSquare[][] {
  const rows = fen.split(' ')[0]?.split('/') ?? [];
  const board: BoardSquare[][] = [];
  for (const row of rows.slice(0, 8)) {
    const squares: BoardSquare[] = [];
    for (const char of row) {
      if (/[1-8]/.test(char)) {
        const empty = Number(char);
        for (let i = 0; i < empty; i += 1) squares.push(null);
      } else {
        const lower = char.toLowerCase() as PieceType;
        if (PIECE_VALUES[lower] === undefined) continue;
        squares.push({ type: lower, color: char === char.toUpperCase() ? 'w' : 'b' });
      }
    }
    while (squares.length < 8) squares.push(null);
    board.push(squares);
  }
  while (board.length < 8) board.push([null, null, null, null, null, null, null, null]);
  return board;
}

/** Material points per side. Pawn 1, knight and bishop 3, rook 5, queen 9. */
export function materialFromFen(fen: string): { w: number; b: number } {
  const total = { w: 0, b: 0 };
  for (const row of boardFromFen(fen)) {
    for (const square of row) {
      if (!square) continue;
      total[square.color] += PIECE_VALUES[square.type] ?? 0;
    }
  }
  return total;
}

/** Find a king square by FEN. Returns a square name or null. */
export function kingSquare(fen: string, color: PieceColor): string | null {
  const board = boardFromFen(fen);
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const square = board[row][file];
      if (square && square.type === 'k' && square.color === color) {
        return squareName(file, row);
      }
    }
  }
  return null;
}

/** Split a UCI move into its parts. */
export function splitUci(uci: string): { from: string; to: string; promotion?: string } {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci.slice(4, 5) : undefined,
  };
}

/** True when the move is a pawn push, used for the "quiet moves" rule. */
export function isPawnPush(uci: string, fen: string): boolean {
  const board = boardFromFen(fen);
  const { from } = splitUci(uci);
  const file = FILES.indexOf(from.slice(0, 1) as (typeof FILES)[number]);
  const rank = Number(from.slice(1));
  if (file < 0 || !rank) return false;
  const piece = board[8 - rank]?.[file];
  return piece?.type === 'p';
}
