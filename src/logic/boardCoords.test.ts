import {
  displayIndex,
  isDisplayCellDark,
  isSquareDark,
  squareAtDisplay,
  squareToXY,
  xyToSquare,
  type Orientation,
} from './boardCoords';

const ALL_SQUARES: string[] = [];
for (const file of 'abcdefgh') {
  for (let rank = 1; rank <= 8; rank += 1) ALL_SQUARES.push(`${file}${rank}`);
}

describe('board setup and coordinates, White at the bottom', () => {
  it('puts a1 at the bottom left and h8 at the top right', () => {
    const size = 80;
    expect(squareToXY('a1', 'w', size)).toEqual({ x: 0, y: 7 * size });
    expect(squareToXY('h1', 'w', size)).toEqual({ x: 7 * size, y: 7 * size });
    expect(squareToXY('a8', 'w', size)).toEqual({ x: 0, y: 0 });
    expect(squareToXY('h8', 'w', size)).toEqual({ x: 7 * size, y: 0 });
    expect(squareToXY('e4', 'w', size)).toEqual({ x: 4 * size, y: 4 * size });
  });

  it('puts files a-h left to right and ranks 1-8 bottom to top', () => {
    const size = 80;
    for (let col = 0; col < 8; col += 1) {
      expect(squareAtDisplay(col, 7, 'w')).toBe(`${'abcdefgh'[col]}1`);
      expect(squareAtDisplay(col, 0, 'w')).toBe(`${'abcdefgh'[col]}8`);
    }
    for (let row = 0; row < 8; row += 1) {
      expect(squareAtDisplay(0, row, 'w')).toBe(`a${8 - row}`);
    }
    expect(squareToXY('c6', 'w', size)).toEqual({ x: 2 * size, y: 2 * size });
  });

  it('makes a1 dark and h1 light', () => {
    expect(isSquareDark('a1')).toBe(true);
    expect(isSquareDark('h1')).toBe(false);
    expect(isSquareDark('a8')).toBe(false);
    expect(isSquareDark('h8')).toBe(true);
    expect(isSquareDark('d4')).toBe(true);
    expect(isSquareDark('e4')).toBe(false);
  });

  it('paints the screen cells with the right colours', () => {
    // White's view: bottom-left (a1) is dark.
    expect(isDisplayCellDark(0, 7, 'w')).toBe(true);
    // Black's view: bottom-left is h8, which is dark too; top-left h1 is light.
    expect(isDisplayCellDark(0, 0, 'b')).toBe(false);
    for (const orientation of ['w', 'b'] as Orientation[]) {
      for (let col = 0; col < 8; col += 1) {
        for (let row = 0; row < 8; row += 1) {
          const square = squareAtDisplay(col, row, orientation);
          expect(isDisplayCellDark(col, row, orientation)).toBe(isSquareDark(square));
        }
      }
    }
  });

  it('turns the board 180 degrees when flipped', () => {
    const size = 80;
    expect(squareToXY('h1', 'b', size)).toEqual({ x: 0, y: 0 });
    expect(squareToXY('a8', 'b', size)).toEqual({ x: 7 * size, y: 7 * size });
    expect(squareToXY('a1', 'b', size)).toEqual({ x: 7 * size, y: 0 });
    expect(displayIndex('a1', 'b')).toEqual({ col: 7, row: 0 });
    expect(squareAtDisplay(0, 0, 'b')).toBe('h1');
  });

  it('maps every square to a point and back in both views', () => {
    const size = 72;
    for (const orientation of ['w', 'b'] as Orientation[]) {
      for (const square of ALL_SQUARES) {
        const { x, y } = squareToXY(square, orientation, size);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(8 * size);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(8 * size);
        expect(xyToSquare(x + size / 2, y + size / 2, orientation, size)).toBe(square);
      }
    }
  });

  it('returns null for points outside the board', () => {
    expect(xyToSquare(-1, 10, 'w', 80)).toBeNull();
    expect(xyToSquare(10, 640, 'w', 80)).toBeNull();
    expect(xyToSquare(10, 10, 'w', 0)).toBeNull();
  });
});
