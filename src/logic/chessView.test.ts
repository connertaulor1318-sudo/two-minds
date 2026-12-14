import {
  boardFromFen,
  isPawnPush,
  kingSquare,
  materialFromFen,
  splitUci,
  squareName,
} from './chessView';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('boardFromFen', () => {
  it('gives 8 rows of 8 squares', () => {
    const board = boardFromFen(START);
    expect(board).toHaveLength(8);
    board.forEach((row) => expect(row).toHaveLength(8));
  });

  it('puts the black rook top left and the white rook bottom left', () => {
    const board = boardFromFen(START);
    expect(board[0][0]).toEqual({ type: 'r', color: 'b' });
    expect(board[7][0]).toEqual({ type: 'r', color: 'w' });
  });

  it('fills empty squares with null', () => {
    const board = boardFromFen(START);
    expect(board[4][4]).toBeNull();
  });

  it('survives a broken FEN', () => {
    expect(() => boardFromFen('nonsense')).not.toThrow();
    expect(boardFromFen('')).toHaveLength(8);
  });
});

describe('materialFromFen', () => {
  it('counts 39 points a side at the start', () => {
    expect(materialFromFen(START)).toEqual({ w: 39, b: 39 });
  });

  it('counts a missing queen as 9 points', () => {
    expect(materialFromFen('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').b).toBe(30);
  });
});

describe('kingSquare', () => {
  it('finds both kings at the start', () => {
    expect(kingSquare(START, 'w')).toBe('e1');
    expect(kingSquare(START, 'b')).toBe('e8');
  });

  it('returns null when the king is gone', () => {
    expect(kingSquare('8/8/8/8/8/8/8/8 w - - 0 1', 'w')).toBeNull();
  });
});

describe('splitUci', () => {
  it('splits a plain move', () => {
    expect(splitUci('e2e4')).toEqual({ from: 'e2', to: 'e4', promotion: undefined });
  });

  it('keeps a promotion piece', () => {
    expect(splitUci('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
  });
});

describe('squareName', () => {
  it('maps the top left to a8', () => {
    expect(squareName(0, 0)).toBe('a8');
    expect(squareName(7, 7)).toBe('h1');
  });
});

describe('isPawnPush', () => {
  it('knows a pawn move from a piece move', () => {
    expect(isPawnPush('e2e4', START)).toBe(true);
    expect(isPawnPush('g1f3', START)).toBe(false);
  });

  it('is false for a junk move', () => {
    expect(isPawnPush('zz', START)).toBe(false);
  });
});
