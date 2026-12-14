import {
  createMoodState,
  advanceMood,
  looksLikeTaunt,
  moodFromScore,
  scoreDelta,
  MOOD_DRIFT,
  type MoodEvent,
  type MoodState,
} from './mood';

const baseEvent = (overrides: Partial<MoodEvent> = {}): MoodEvent => ({
  ply: 1,
  capturedValue: 0,
  gaveCheck: false,
  isInCheck: false,
  lostValue: 0,
  missedCapture: false,
  materialDiff: 0,
  taunted: false,
  quiet: false,
  ...overrides,
});

describe('moodFromScore', () => {
  it('maps the bands in order', () => {
    expect(moodFromScore(9)).toBe('cocky');
    expect(moodFromScore(6)).toBe('cocky');
    expect(moodFromScore(5)).toBe('confident');
    expect(moodFromScore(0)).toBe('calm');
    expect(moodFromScore(-2)).toBe('calm');
    expect(moodFromScore(-3)).toBe('tilted');
    expect(moodFromScore(-7)).toBe('tilted');
    expect(moodFromScore(-8)).toBe('desperate');
  });

  it('clamps wild scores', () => {
    expect(moodFromScore(999)).toBe('cocky');
    expect(moodFromScore(-999)).toBe('desperate');
  });
});

describe('scoreDelta', () => {
  it('pays for a capture, more for a big one', () => {
    expect(scoreDelta(baseEvent({ capturedValue: 1 }))).toBe(2);
    expect(scoreDelta(baseEvent({ capturedValue: 3 }))).toBe(2);
    expect(scoreDelta(baseEvent({ capturedValue: 5 }))).toBe(3);
    expect(scoreDelta(baseEvent({ capturedValue: 9 }))).toBe(3);
  });

  it('pays for a check and charges for being checked', () => {
    expect(scoreDelta(baseEvent({ gaveCheck: true }))).toBe(1);
    expect(scoreDelta(baseEvent({ isInCheck: true }))).toBe(-1);
  });

  it('charges for lost pieces by size', () => {
    expect(scoreDelta(baseEvent({ lostValue: 1 }))).toBe(-1);
    expect(scoreDelta(baseEvent({ lostValue: 5 }))).toBe(-3);
    expect(scoreDelta(baseEvent({ lostValue: 9 }))).toBe(-4);
  });

  it('charges for a missed capture and for a taunt', () => {
    expect(scoreDelta(baseEvent({ missedCapture: true }))).toBe(-2);
    expect(scoreDelta(baseEvent({ taunted: true }))).toBe(-1);
  });

  it('ignores the standing material balance on its own', () => {
    expect(scoreDelta(baseEvent({ materialDiff: 8 }))).toBe(0);
    expect(scoreDelta(baseEvent({ materialDiff: -8 }))).toBe(0);
  });

  it('charges for every tenth quiet move', () => {
    expect(scoreDelta(baseEvent({ quiet: true, quietCount: 9 }))).toBe(0);
    expect(scoreDelta(baseEvent({ quiet: true, quietCount: 10 }))).toBe(-2);
    expect(scoreDelta(baseEvent({ quiet: true, quietCount: 20 }))).toBe(-2);
  });

  it('caps the swing in one move', () => {
    const crash = baseEvent({ lostValue: 9, isInCheck: true, missedCapture: true, taunted: true });
    expect(scoreDelta(crash)).toBe(-5);
  });
});

describe('advanceMood', () => {
  it('starts calm', () => {
    expect(createMoodState()).toEqual({ mood: 'calm', score: 0, sincePly: 0, quietPlies: 0 });
  });

  it('goes tilted after losing the queen', () => {
    const next = advanceMood(createMoodState(), baseEvent({ ply: 8, lostValue: 9, materialDiff: -3 }));
    expect(next.score).toBe(-4);
    expect(next.mood).toBe('tilted');
    expect(next.sincePly).toBe(8);
  });

  it('keeps a tilt for the minimum time even after a good move', () => {
    const tilted: MoodState = { mood: 'tilted', score: -6, sincePly: 2, quietPlies: 0 };
    const next = advanceMood(tilted, baseEvent({ ply: 5, capturedValue: 9 }));
    expect(next.mood).toBe('tilted');
    expect(next.score).toBe(-2);
  });

  it('lets the tilt go once the minimum time passes and the score recovers', () => {
    const tilted: MoodState = { mood: 'tilted', score: -5, sincePly: 1, quietPlies: 0 };
    const next = advanceMood(tilted, baseEvent({ ply: 10, capturedValue: 9, gaveCheck: true }));
    expect(next.score).toBe(0);
    expect(next.mood).toBe('calm');
  });

  it('goes resigned when far behind with a bad score', () => {
    const state: MoodState = { mood: 'desperate', score: -10, sincePly: 4, quietPlies: 0 };
    const next = advanceMood(state, baseEvent({ ply: 12, materialDiff: -8, missedCapture: true }));
    expect(next.mood).toBe('resigned');
  });

  it('drifts back toward calm when nothing happens', () => {
    const state: MoodState = { mood: 'confident', score: 3, sincePly: 1, quietPlies: 0 };
    const next = advanceMood(state, baseEvent({ ply: 2, quiet: true }));
    expect(next.score).toBe(3 - MOOD_DRIFT);
    expect(next.mood).toBe('calm');
  });

  it('counts quiet moves and punishes a long run', () => {
    let state = createMoodState();
    for (let ply = 1; ply <= 10; ply += 1) {
      state = advanceMood(state, baseEvent({ ply, quiet: true }));
    }
    expect(state.quietPlies).toBe(10);
    expect(state.score).toBe(-2);
    expect(state.mood).toBe('calm');
  });

  it('resets the quiet run on a capture', () => {
    let state = createMoodState();
    state = advanceMood(state, baseEvent({ ply: 1, quiet: true }));
    state = advanceMood(state, baseEvent({ ply: 2, quiet: true }));
    expect(state.quietPlies).toBe(2);
    state = advanceMood(state, baseEvent({ ply: 3, capturedValue: 1 }));
    expect(state.quietPlies).toBe(0);
  });

  it('goes confident on a good capture and check', () => {
    const next = advanceMood(
      createMoodState(),
      baseEvent({ ply: 3, capturedValue: 9, gaveCheck: true }),
    );
    expect(next.mood).toBe('confident');
    expect(next.score).toBe(4);
  });

  it('reaches cocky after a few good turns in a row', () => {
    let state = createMoodState();
    state = advanceMood(state, baseEvent({ ply: 2, capturedValue: 9, gaveCheck: true }));
    expect(state.score).toBe(4);
    state = advanceMood(state, baseEvent({ ply: 4, capturedValue: 9, gaveCheck: true }));
    expect(state.score).toBe(7);
    expect(state.mood).toBe('cocky');
  });
});

describe('looksLikeTaunt', () => {
  it('spots the bot name', () => {
    expect(looksLikeTaunt('Brother Aldous, that was slow.', 'Brother Aldous')).toBe(true);
  });

  it('spots a taunt word', () => {
    expect(looksLikeTaunt('You are weak.', 'Vera Vandal')).toBe(true);
  });

  it('stays quiet on a neutral line', () => {
    expect(looksLikeTaunt('A small move. Small moves are honest.', 'Vera Vandal')).toBe(false);
    expect(looksLikeTaunt('   ', 'Vera Vandal')).toBe(false);
  });

  it('ignores a one letter name to avoid false hits', () => {
    expect(looksLikeTaunt('I play a pawn', 'V')).toBe(false);
  });
});
