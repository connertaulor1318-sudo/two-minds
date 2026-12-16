import { boardFromFen, squareName, type PieceColor, type PieceType } from '../logic/chessView';

/**
 * Keeps one stable id per piece across moves, so the board can slide the
 * same piece from square to square. Pure logic, easy to unit test.
 */

export interface TrackedPiece {
  id: string;
  type: PieceType;
  color: PieceColor;
  square: string;
}

export interface TrackState {
  pieces: TrackedPiece[];
  nextId: number;
}

export const EMPTY_TRACK: TrackState = { pieces: [], nextId: 1 };

export interface TrackResult {
  state: TrackState;
  /** Pieces that left the board on this change: captures, en passant, a promoted pawn's old shape. */
  exited: TrackedPiece[];
}

const fileDistance = (a: string, b: string): number => Math.abs(a.charCodeAt(0) - b.charCodeAt(0));

const isPromotion = (moverType: PieceType, targetType: PieceType): boolean =>
  moverType === 'p' && (targetType === 'q' || targetType === 'r' || targetType === 'b' || targetType === 'n');

export function trackPosition(
  prev: TrackState,
  fen: string,
  lastMove: { from: string; to: string } | null,
): TrackResult {
  const board = boardFromFen(fen);
  const squares: { square: string; type: PieceType; color: PieceColor }[] = [];
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[row]?.[file] ?? null;
      if (piece) squares.push({ square: squareName(file, row), type: piece.type, color: piece.color });
    }
  }

  const prevBySquare = new Map(prev.pieces.map((piece) => [piece.square, piece]));
  const newBySquare = new Map(squares.map((piece) => [piece.square, piece]));
  const assigned = new Map<string, TrackedPiece>();
  const usedIds = new Set<string>();

  if (lastMove) {
    const mover = prevBySquare.get(lastMove.from);
    const target = newBySquare.get(lastMove.to);
    if (mover && target && target.color === mover.color) {
      if (target.type === mover.type || isPromotion(mover.type, target.type)) {
        assigned.set(lastMove.to, {
          id: mover.id,
          type: target.type,
          color: mover.color,
          square: lastMove.to,
        });
        usedIds.add(mover.id);

        // Castling: the rook slides on the same move.
        if (mover.type === 'k' && fileDistance(lastMove.from, lastMove.to) === 2) {
          const rank = lastMove.to[1];
          const kingFile = lastMove.to[0];
          const rookFrom = `${kingFile === 'g' ? 'h' : 'a'}${rank}`;
          const rookTo = `${kingFile === 'g' ? 'f' : 'd'}${rank}`;
          const rook = prevBySquare.get(rookFrom);
          const rookTarget = newBySquare.get(rookTo);
          if (
            rook &&
            rook.type === 'r' &&
            rook.color === mover.color &&
            rookTarget &&
            rookTarget.type === 'r' &&
            rookTarget.color === rook.color &&
            !assigned.has(rookTo)
          ) {
            assigned.set(rookTo, { id: rook.id, type: 'r', color: rook.color, square: rookTo });
            usedIds.add(rook.id);
          }
        }
      }
    }
  }

  // Every piece that stayed on its square keeps its id.
  for (const piece of squares) {
    if (assigned.has(piece.square)) continue;
    const old = prevBySquare.get(piece.square);
    if (old && !usedIds.has(old.id) && old.type === piece.type && old.color === piece.color) {
      assigned.set(piece.square, {
        id: old.id,
        type: piece.type,
        color: piece.color,
        square: piece.square,
      });
      usedIds.add(old.id);
    }
  }

  // Anything still new gets a fresh id.
  let nextId = prev.nextId;
  for (const piece of squares) {
    if (assigned.has(piece.square)) continue;
    const id = `p${nextId}`;
    nextId += 1;
    assigned.set(piece.square, { id, type: piece.type, color: piece.color, square: piece.square });
    usedIds.add(id);
  }

  const pieces = squares
    .map((piece) => assigned.get(piece.square))
    .filter((piece): piece is TrackedPiece => Boolean(piece));

  const exited = prev.pieces.filter((piece) => !usedIds.has(piece.id));

  return { state: { pieces, nextId }, exited };
}
