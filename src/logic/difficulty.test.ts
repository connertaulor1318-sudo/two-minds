import {
  DIFFICULTY_PRESETS,
  difficultyFor,
  effectiveBlunderChance,
  effectiveTemperature,
  memoryWindow,
  talkHistoryLength,
} from './difficulty';

describe('difficulty presets', () => {
  it('gets harder from Beginner to Expert', () => {
    const order = ['beginner', 'casual', 'club', 'expert'] as const;
    for (let i = 1; i < order.length; i += 1) {
      const previous = DIFFICULTY_PRESETS[order[i - 1]];
      const current = DIFFICULTY_PRESETS[order[i]];
      expect(current.blunderChance).toBeLessThan(previous.blunderChance);
      expect(current.memoryPlies).toBeGreaterThan(previous.memoryPlies);
      expect(current.temperature).toBeLessThan(previous.temperature);
      expect(current.hintLevel).toBeGreaterThan(previous.hintLevel);
      expect(current.discipline).toBeGreaterThan(previous.discipline);
    }
  });

  it('returns copies, so a preset cannot be changed by accident', () => {
    const first = difficultyFor('club');
    first.blunderChance = 1;
    expect(difficultyFor('club').blunderChance).toBe(DIFFICULTY_PRESETS.club.blunderChance);
  });

  it('has a custom preset with editable numbers', () => {
    expect(difficultyFor('custom').preset).toBe('custom');
  });
});

describe('effectiveBlunderChance', () => {
  it('cuts the base chance by discipline', () => {
    expect(effectiveBlunderChance(difficultyFor('beginner'), 'calm')).toBeCloseTo(0.288, 3);
    const expert = effectiveBlunderChance(difficultyFor('expert'), 'calm');
    expect(expert).toBeGreaterThan(0);
    expect(expert).toBeLessThan(0.02);
  });

  it('raises the chance when tilted and lowers it when confident', () => {
    const club = difficultyFor('club');
    const calm = effectiveBlunderChance(club, 'calm');
    expect(effectiveBlunderChance(club, 'tilted')).toBeGreaterThan(calm);
    expect(effectiveBlunderChance(club, 'cocky')).toBeGreaterThan(calm);
    expect(effectiveBlunderChance(club, 'confident')).toBeLessThan(calm);
  });

  it('never goes under zero or over the cap', () => {
    const custom = { ...difficultyFor('custom'), blunderChance: 1, discipline: 0 };
    expect(effectiveBlunderChance(custom, 'tilted')).toBe(0.7);
    const safe = { ...difficultyFor('custom'), blunderChance: 0, discipline: 1 };
    expect(effectiveBlunderChance(safe, 'confident')).toBe(0);
  });
});

describe('effectiveTemperature', () => {
  it('pushes the temperature up with a tilt', () => {
    const club = difficultyFor('club');
    expect(effectiveTemperature(club, 'calm')).toBeCloseTo(0.9, 2);
    expect(effectiveTemperature(club, 'tilted')).toBeCloseTo(1.05, 2);
  });

  it('clamps to a sane range', () => {
    const hot = { ...difficultyFor('custom'), temperature: 1.2 };
    expect(effectiveTemperature(hot, 'tilted')).toBe(1.2);
    const cold = { ...difficultyFor('custom'), temperature: 0 };
    expect(effectiveTemperature(cold, 'resigned')).toBe(0);
  });

  it('uses an explicit base when one is given', () => {
    expect(effectiveTemperature(difficultyFor('club'), 'calm', 0.5)).toBe(0.5);
  });
});

describe('memory and talk size', () => {
  it('gives low difficulty a short memory', () => {
    expect(memoryWindow(difficultyFor('beginner'))).toBe(4);
    expect(memoryWindow(difficultyFor('expert'))).toBe(999);
  });

  it('keeps more table talk for a chatty bot', () => {
    const quiet = talkHistoryLength({ ...difficultyFor('custom'), chattiness: 0 });
    const loud = talkHistoryLength({ ...difficultyFor('custom'), chattiness: 1 });
    expect(loud).toBeGreaterThan(quiet);
  });
});
