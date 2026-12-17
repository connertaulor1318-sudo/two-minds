import { Chess } from 'chess.js';
import { evalPosition, evaluateFen, formatEval, isDarkSquare, whiteBarFraction } from './eval';
import { START_FEN } from '../testing/fixtures';

describe('the local evaluator', () => {
  it('starts level from the first position', () => {
    expect(Math.abs(evaluateFen(START_FEN))).toBeLessThan(0.2);
    expect(evalPosition(START_FEN).text).toBe('0.0');
  });

  it('favours White when Black is a queen down', () => {
    // Black's queen is missing from the back rank.
    const fen = 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const score = evaluateFen(fen);
    expect(score).toBeGreaterThan(5);
    expect(evalPosition(fen).label).toContain('White is ahead');
  });

  it('favours Black when White is a rook down', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1';
    const score = evaluateFen(fen);
    expect(score).toBeLessThan(-4);
    expect(evalPosition(fen).text.startsWith('−')).toBe(true);
  });

  it('moves after every move in a real game', () => {
    const chess = new Chess();
    const start = evaluateFen(chess.fen());
    chess.move('e4');
    const after = evaluateFen(chess.fen());
    expect(after).not.toBe(start);
  });

  it('formats scores with a sign and one decimal', () => {
    expect(formatEval(1.24)).toBe('+1.2');
    expect(formatEval(-1.26)).toBe('−1.3');
    expect(formatEval(0)).toBe('0.0');
    expect(formatEval(100)).toBe('+20.0');
    expect(formatEval(-100)).toBe('−20.0');
  });

  it('gives a bar share between 0 and 1, with a slice for both sides', () => {
    expect(whiteBarFraction(0)).toBeCloseTo(0.5, 5);
    expect(whiteBarFraction(5)).toBeGreaterThan(0.9);
    expect(whiteBarFraction(-5)).toBeLessThan(0.1);
    expect(whiteBarFraction(100)).toBeLessThanOrEqual(0.94);
    expect(whiteBarFraction(-100)).toBeGreaterThanOrEqual(0.06);
  });

  it('knows dark and light squares', () => {
    expect(isDarkSquare(0, 0)).toBe(true); // a1
    expect(isDarkSquare(7, 0)).toBe(false); // h1
    expect(isDarkSquare(0, 7)).toBe(false); // a8
    expect(isDarkSquare(7, 7)).toBe(true); // h8
  });
});
