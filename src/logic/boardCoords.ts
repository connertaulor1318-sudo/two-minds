/**
 * Board geometry helpers. Pure functions, shared by the board view and its tests.
 *
 * The board is always seen from White's side unless flipped ('b').
 * In White's view: files a-h go left to right, ranks 8-1 go top to bottom
 * (so rank 1 is at the bottom). a1 is a dark square, h1 is a light square.
 * In Black's view the whole board turns 180 degrees.
 */

export type Orientation = 'w' | 'b';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function squareName(fileIndex: number, rowIndex: number): string {
  return `${FILES[fileIndex]}${8 - rowIndex}`;
}

/** Board array row (0 = rank 8) and file (0 = a) for a square like "e4". */
export function squareToBoardIndex(square: string): { file: number; rank: number } | null {
  if (!/^[a-h][1-8]$/.test(square)) return null;
  return { file: square.charCodeAt(0) - 97, rank: Number(square[1]) };
}

/** Board array index for a square. Row 0 is rank 8, file 0 is a. */
export function squareToRowCol(square: string): { row: number; col: number } | null {
  const parsed = squareToBoardIndex(square);
  if (!parsed) return null;
  return { row: 8 - parsed.rank, col: parsed.file };
}

/** True when the square is dark. a1 is dark, h1 is light, a8 is light. */
export function isSquareDark(square: string): boolean {
  const parsed = squareToBoardIndex(square);
  if (!parsed) return false;
  const rankIndex = parsed.rank - 1; // 0..7 from rank 1
  return (parsed.file + rankIndex) % 2 === 0;
}

/** Column and row on screen (0..7) for a board square, given the orientation. */
export function displayIndex(square: string, orientation: Orientation): { col: number; row: number } | null {
  const parsed = squareToBoardIndex(square);
  if (!parsed) return null;
  const col = orientation === 'b' ? 7 - parsed.file : parsed.file;
  const row = orientation === 'b' ? parsed.rank - 1 : 8 - parsed.rank;
  return { col, row };
}

/** Square name for a screen cell, given the orientation. */
export function squareAtDisplay(displayCol: number, displayRow: number, orientation: Orientation): string {
  const file = orientation === 'b' ? 7 - displayCol : displayCol;
  const rank = orientation === 'b' ? 8 - (7 - displayRow) : 8 - displayRow;
  return `${FILES[file]}${rank}`;
}

/** Top-left pixel of a square on the board. */
export function squareToXY(
  square: string,
  orientation: Orientation,
  squareSize: number,
): { x: number; y: number } {
  const index = displayIndex(square, orientation);
  if (!index) return { x: 0, y: 0 };
  return { x: index.col * squareSize, y: index.row * squareSize };
}

/** Square under a pixel point on the board, or null when outside. */
export function xyToSquare(
  x: number,
  y: number,
  orientation: Orientation,
  squareSize: number,
): string | null {
  if (squareSize <= 0) return null;
  const col = Math.floor(x / squareSize);
  const row = Math.floor(y / squareSize);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return squareAtDisplay(col, row, orientation);
}

/** True when the screen cell is a dark square. A 180-degree flip keeps the colour pattern. */
export function isDisplayCellDark(displayCol: number, displayRow: number, _orientation?: Orientation): boolean {
  return (displayCol + displayRow) % 2 === 1;
}
