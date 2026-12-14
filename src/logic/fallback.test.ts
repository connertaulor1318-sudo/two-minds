import type { LegalMove } from '../types/game';
import { pickBlunderMove, pickFallbackMove } from './fallback';
import { createRng } from './random';

const moves: LegalMove[] = [
  { uci: 'e2e4', san: 'e4', capture: false, check: false, promotion: false, capturedValue: 0 },
  { uci: 'd1d8', san: 'Qxd8+', capture: true, check: true, promotion: false, capturedValue: 9 },
  { uci: 'b1c3', san: 'Nc3', capture: false, check: false, promotion: false, capturedValue: 0 },
  { uci: 'f3e4', san: 'Nxe4', capture: true, check: false, promotion: false, capturedValue: 1 },
  { uci: 'e7e8q', san: 'e8=Q+', capture: false, check: true, promotion: true, capturedValue: 0 },
];

describe('pickFallbackMove', () => {
  it('takes the most valuable capture', () => {
    const picked = pickFallbackMove(moves, createRng(3));
    expect(picked?.uci).toBe('d1d8');
  });

  it('falls back to a check when no capture exists', () => {
    const quiet = moves.filter((move) => !move.capture);
    const picked = pickFallbackMove(quiet, createRng(3));
    expect(picked?.check).toBe(true);
  });

  it('always returns a legal move from the list', () => {
    const rng = createRng(9);
    for (let i = 0; i < 30; i += 1) {
      const picked = pickFallbackMove(moves, rng);
      expect(picked).not.toBeNull();
      expect(moves.map((move) => move.uci)).toContain(picked?.uci);
    }
  });

  it('returns null when there are no moves', () => {
    expect(pickFallbackMove([], createRng(1))).toBeNull();
  });
});

describe('pickBlunderMove', () => {
  it('never repeats the move the model wanted', () => {
    const rng = createRng(4);
    for (let i = 0; i < 20; i += 1) {
      const picked = pickBlunderMove(moves, 'e2e4', rng);
      expect(picked?.uci).not.toBe('e2e4');
    }
  });

  it('returns null when only one move exists', () => {
    expect(pickBlunderMove([moves[0]], 'e2e4', createRng(1))).toBeNull();
  });
});
