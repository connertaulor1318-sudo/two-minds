import { ELO_K, START_ELO, clampElo, eloDelta, eloForGame, expectedScore, formatEloChange } from './elo';

describe('Elo', () => {
  it('starts at 1200 with K = 32', () => {
    expect(START_ELO).toBe(1200);
    expect(ELO_K).toBe(32);
  });

  it('gives an even chance to equal ratings', () => {
    expect(expectedScore(1200, 1200)).toBeCloseTo(0.5, 5);
    expect(eloDelta(1200, 1200, 1)).toBe(16);
    expect(eloDelta(1200, 1200, 0)).toBe(-16);
    expect(eloDelta(1200, 1200, 0.5)).toBe(0);
  });

  it('gives fewer points for beating a lower rated mind', () => {
    const vsLower = eloDelta(1400, 1200, 1);
    const vsHigher = eloDelta(1200, 1400, 1);
    expect(vsLower).toBeLessThan(16);
    expect(vsHigher).toBeGreaterThan(16);
    expect(vsLower).toBeGreaterThan(0);
  });

  it('always moves a decided game by at least one point', () => {
    expect(eloDelta(3000, 100, 1)).toBeGreaterThanOrEqual(1);
    expect(eloDelta(100, 3000, 0)).toBeLessThanOrEqual(-1);
  });

  it('updates both sides of a finished game and keeps the total close to even', () => {
    const win = eloForGame(1200, 1200, 'w');
    expect(win.whiteAfter).toBe(1216);
    expect(win.blackAfter).toBe(1184);
    expect(win.whiteDelta + win.blackDelta).toBe(0);

    const draw = eloForGame(1300, 1200, null);
    expect(draw.whiteDelta).toBeLessThan(0);
    expect(draw.blackDelta).toBeGreaterThan(0);
    expect(draw.whiteBefore).toBe(1300);
    expect(draw.blackBefore).toBe(1200);
  });

  it('clamps ratings to a safe range', () => {
    expect(clampElo(-50)).toBe(100);
    expect(clampElo(99999)).toBe(3000);
    expect(clampElo(Number.NaN)).toBe(1200);
  });

  it('formats a change in plain text', () => {
    expect(formatEloChange(1200, 1216)).toBe('+16 → 1216');
    expect(formatEloChange(1200, 1184)).toBe('-16 → 1184');
    expect(formatEloChange(1200, 1200)).toBe('0 → 1200');
  });
});
