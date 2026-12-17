import type { Difficulty, DifficultyId, Mood } from '../types/bot';

export const DIFFICULTY_PRESETS: Record<Exclude<DifficultyId, 'custom'>, Difficulty> = {
  beginner: {
    preset: 'beginner',
    hintLevel: 0,
    blunderChance: 0.32,
    memoryPlies: 4,
    temperature: 1.0,
    discipline: 0.2,
    chattiness: 0.55,
  },
  casual: {
    preset: 'casual',
    hintLevel: 1,
    blunderChance: 0.18,
    memoryPlies: 8,
    temperature: 0.95,
    discipline: 0.4,
    chattiness: 0.6,
  },
  club: {
    preset: 'club',
    hintLevel: 2,
    blunderChance: 0.08,
    memoryPlies: 20,
    temperature: 0.9,
    discipline: 0.65,
    chattiness: 0.5,
  },
  expert: {
    preset: 'expert',
    hintLevel: 3,
    blunderChance: 0.02,
    memoryPlies: 999,
    temperature: 0.8,
    discipline: 0.85,
    chattiness: 0.4,
  },
};

export const DIFFICULTY_LABELS: Record<DifficultyId, string> = {
  beginner: 'Beginner',
  casual: 'Casual',
  club: 'Club',
  expert: 'Expert',
  custom: 'Custom',
};

/** The default model temperature. Lively voices, still safe for JSON replies. */
export const DEFAULT_TEMPERATURE = 0.9;

export const DEFAULT_CUSTOM_DIFFICULTY: Difficulty = {
  preset: 'custom',
  hintLevel: 2,
  blunderChance: 0.1,
  memoryPlies: 20,
  temperature: DEFAULT_TEMPERATURE,
  discipline: 0.6,
  chattiness: 0.5,
};

export function difficultyFor(id: DifficultyId): Difficulty {
  if (id === 'custom') return { ...DEFAULT_CUSTOM_DIFFICULTY };
  return { ...DIFFICULTY_PRESETS[id] };
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function cloneDifficulty(diff: Difficulty): Difficulty {
  return { ...diff };
}

/**
 * The four difficulty numbers are nudged again by the bot's mood.
 * A tilt makes it play faster and looser; a calm bot is steadier.
 */
export const MOOD_TEMPERATURE_DELTA: Record<Mood, number> = {
  calm: 0,
  confident: 0.05,
  cocky: 0.1,
  tilted: 0.15,
  desperate: 0.1,
  resigned: -0.05,
};

export const MOOD_BLUNDER_DELTA: Record<Mood, number> = {
  calm: 0,
  confident: -0.03,
  cocky: 0.08,
  tilted: 0.22,
  desperate: 0.12,
  resigned: 0.15,
};

/** Base blunder chance, cut down by discipline and pushed up by mood. */
export function effectiveBlunderChance(diff: Difficulty, mood: Mood): number {
  const base = clamp01(diff.blunderChance) * (1 - 0.5 * clamp01(diff.discipline));
  return Number(Math.min(0.7, Math.max(0, base + MOOD_BLUNDER_DELTA[mood])).toFixed(3));
}

/** Temperature actually sent to the provider. Clamped to a sane range. */
export function effectiveTemperature(diff: Difficulty, mood: Mood, base?: number): number {
  const t = (base ?? diff.temperature) + MOOD_TEMPERATURE_DELTA[mood];
  return Number(Math.min(1.2, Math.max(0, t)).toFixed(2));
}

/** Anthropic rejects anything over 1.0. */
export function providerTemperature(temperature: number, provider?: string): number {
  const t = Number.isFinite(temperature) ? temperature : DEFAULT_TEMPERATURE;
  const max = provider === 'anthropic' ? 1.0 : 1.2;
  return Math.min(max, Math.max(0, t));
}

/** How many earlier moves the prompt may show. */
export function memoryWindow(diff: Difficulty): number {
  return Math.max(0, Math.floor(diff.memoryPlies));
}

/** How many table-talk lines are kept on screen. */
export function talkHistoryLength(diff: Difficulty): number {
  return 6 + Math.round(clamp01(diff.chattiness) * 10);
}
