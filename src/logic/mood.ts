import type { Mood } from '../types/bot';

/**
 * Mood is a small number, moved only by real board events.
 * It drifts back toward zero each move, so a bot can calm down.
 */
export interface MoodState {
  mood: Mood;
  score: number;
  /** Ply when the mood last changed. Used for the tilt stickiness. */
  sincePly: number;
  /** How many quiet moves in a row (no capture, no pawn move). */
  quietPlies: number;
}

export interface MoodEvent {
  ply: number;
  /** Value of the piece this bot just took. 0 if no capture. */
  capturedValue: number;
  /** This bot gave check with its move. */
  gaveCheck: boolean;
  /** This bot is in check now. */
  isInCheck: boolean;
  /** Value of the bot's own piece lost on the opponent's last move. */
  lostValue: number;
  /** The bot had a capture available but moved without taking. */
  missedCapture: boolean;
  /** Material points from this bot's point of view. */
  materialDiff: number;
  /** The opponent said something aimed at this bot. */
  taunted: boolean;
  /** This move was quiet: no capture, no pawn push. */
  quiet: boolean;
  /** Quiet moves in a row after this move. Filled in by advanceMood. */
  quietCount?: number;
}

export const INITIAL_MOOD: MoodState = { mood: 'calm', score: 0, sincePly: 0, quietPlies: 0 };

export const createMoodState = (): MoodState => ({ ...INITIAL_MOOD });

export const MOOD_MIN_SCORE = -10;
export const MOOD_MAX_SCORE = 10;
/** A tilt lasts at least this many plies before it can calm down. */
export const TILT_MIN_PLIES = 6;
/** A quiet run of this many plies counts as no progress and costs mood. */
export const QUIET_STREAK_LIMIT = 10;
/** Every move pulls the score this far back toward calm. */
export const MOOD_DRIFT = 1;

const clampScore = (n: number): number =>
  Math.max(MOOD_MIN_SCORE, Math.min(MOOD_MAX_SCORE, Math.round(n)));

/** Score bands to mood. The score is always the source of truth. */
export function moodFromScore(score: number): Mood {
  const s = clampScore(score);
  if (s >= 6) return 'cocky';
  if (s >= 3) return 'confident';
  if (s >= -2) return 'calm';
  if (s >= -7) return 'tilted';
  return 'desperate';
}

/**
 * Moves that hurt or help the score. All numbers live here, nowhere else.
 * The standing material balance is not scored here: only the pieces that move
 * on this ply. Otherwise a bot one pawn up would climb forever.
 */
export function scoreDelta(event: MoodEvent): number {
  let delta = 0;

  if (event.capturedValue > 0) delta += event.capturedValue >= 5 ? 3 : 2;
  if (event.gaveCheck) delta += 1;
  if (event.isInCheck) delta -= 1;
  if (event.lostValue >= 9) delta -= 4;
  else if (event.lostValue >= 5) delta -= 3;
  else if (event.lostValue > 0) delta -= 1;
  if (event.missedCapture) delta -= 2;
  if (event.taunted) delta -= 1;

  // Every tenth quiet move in a row: no progress, mood slips.
  const quietCount = event.quietCount ?? 0;
  if (event.quiet && quietCount > 0 && quietCount % QUIET_STREAK_LIMIT === 0) {
    delta -= 2;
  }

  return Math.max(-5, Math.min(5, delta));
}

/**
 * Move the mood on by one ply.
 * Tilt sticks: once tilted, the bot stays tilted until the minimum time has
 * passed and its score climbs back above -3. It can be tilted to the end.
 */
export function advanceMood(prev: MoodState, event: MoodEvent): MoodState {
  const quietPlies = event.quiet ? prev.quietPlies + 1 : 0;
  const drift = prev.score > 0 ? -MOOD_DRIFT : prev.score < 0 ? MOOD_DRIFT : 0;
  const score = clampScore(prev.score + drift + scoreDelta({ ...event, quietCount: quietPlies }));

  let next: Mood = moodFromScore(score);

  // Down a lot of material and out of ideas: resigned.
  if (score <= -8 && event.materialDiff <= -7) next = 'resigned';

  // A tilt cannot be shaken off at once.
  const tiltAge = event.ply - prev.sincePly;
  const holdingTilt = prev.mood === 'tilted' && (tiltAge < TILT_MIN_PLIES || score <= -3);
  if (holdingTilt && next !== 'desperate' && next !== 'resigned') next = 'tilted';

  return {
    mood: next,
    score,
    sincePly: next === prev.mood ? prev.sincePly : event.ply,
    quietPlies,
  };
}

export interface MoodModifiers {
  /** Added to the blunder chance, 0..1. */
  blunderDelta: number;
  /** Added to the temperature. */
  temperatureDelta: number;
  /** 0..1, how much the prompt pushes attack and checks. */
  aggression: number;
  /** 0..1, how much the prompt says to ignore defence. */
  recklessness: number;
  /** One sentence the prompt gets about the mood. */
  promptLine: string;
}

export const MOOD_MODIFIERS: Record<Mood, MoodModifiers> = {
  calm: {
    blunderDelta: 0,
    temperatureDelta: 0,
    aggression: 0.3,
    recklessness: 0.1,
    promptLine: 'You are calm. Play your normal game, take your time, keep your head.',
  },
  confident: {
    blunderDelta: -0.02,
    temperatureDelta: 0.05,
    aggression: 0.45,
    recklessness: 0.15,
    promptLine: 'You feel confident. You can push a little, but keep the position sound.',
  },
  cocky: {
    blunderDelta: 0.08,
    temperatureDelta: 0.15,
    aggression: 0.7,
    recklessness: 0.55,
    promptLine:
      'You are cocky. You think the opponent is weak, so you go for flashy moves and you under-defend.',
  },
  tilted: {
    blunderDelta: 0.2,
    temperatureDelta: 0.25,
    aggression: 0.95,
    recklessness: 0.8,
    promptLine:
      'You are angry and tilted. You play fast, you want checks and captures, and you ignore your own defences.',
  },
  desperate: {
    blunderDelta: 0.12,
    temperatureDelta: 0.12,
    aggression: 0.85,
    recklessness: 0.7,
    promptLine:
      'You are desperate. You will take anything with a chance, even a bad trade that creates chaos.',
  },
  resigned: {
    blunderDelta: 0.15,
    temperatureDelta: -0.05,
    aggression: 0.2,
    recklessness: 0.4,
    promptLine:
      'You are resigned. You expect to lose, your lines are flat, and you still play a legal move every turn.',
  },
};

export function moodModifiers(mood: Mood): MoodModifiers {
  return MOOD_MODIFIERS[mood];
}

const TAUNT_WORDS = [
  'weak',
  'joke',
  'scared',
  'afraid',
  'child',
  'clown',
  'helpless',
  'pity',
];

/** Rules for deciding if an opponent line is aimed at this bot. Simple and testable. */
export function looksLikeTaunt(say: string, botName: string): boolean {
  const text = say.toLowerCase();
  if (!text.trim()) return false;
  const name = botName.trim().toLowerCase();
  if (name.length > 1 && text.includes(name)) return true;
  return TAUNT_WORDS.some((word) => text.includes(word));
}
