import type { Bot } from '../types/bot';
import type { LegalMove } from '../types/game';
import { NEUTRAL_VOICE } from '../mock/voices';
import { pickOne } from './random';

/**
 * A simple, always-legal rule for the last-resort move:
 * best capture, else a check, else anything.
 */
export function pickFallbackMove(
  legal: readonly LegalMove[],
  rng: () => number,
): LegalMove | null {
  if (legal.length === 0) return null;
  const captures = legal.filter((move) => move.capture);
  if (captures.length > 0) {
    const best = [...captures].sort((a, b) => b.capturedValue - a.capturedValue);
    const top = best.filter((move) => move.capturedValue === best[0].capturedValue);
    const picked = pickOne(top, rng);
    if (picked) return picked;
  }
  const checks = legal.filter((move) => move.check);
  if (checks.length > 0) {
    const picked = pickOne(checks, rng);
    if (picked) return picked;
  }
  return pickOne(legal, rng);
}

/** A random legal move, never the one the model wanted. */
export function pickBlunderMove(
  legal: readonly LegalMove[],
  avoidUci: string,
  rng: () => number,
): LegalMove | null {
  const choices = legal.filter((move) => move.uci !== avoidUci);
  return pickOne(choices, rng);
}

/** A line for when the app overrides the move. Uses the mind's own phrase when it has one. */
export function blunderLine(bot: Bot, rng: () => number): string {
  if (bot.persona.catchphrases.length > 0 && rng() < 0.35) {
    return pickOne(bot.persona.catchphrases, rng) ?? NEUTRAL_VOICE.blunder[0];
  }
  return pickOne(NEUTRAL_VOICE.blunder, rng) ?? 'That was not the move I wanted.';
}

/** The line for when two model calls failed and a rule picked the move. */
export function fallbackLine(bot: Bot, rng: () => number): string {
  if (bot.persona.catchphrases.length > 0 && rng() < 0.25) {
    return pickOne(bot.persona.catchphrases, rng) ?? NEUTRAL_VOICE.fallback[0];
  }
  return pickOne(NEUTRAL_VOICE.fallback, rng) ?? 'Not what I meant to do.';
}

/** A plain, natural line when a model gave a chess-plan line instead of talk. */
export function safeTalkLine(bot: Bot, rng: () => number): string {
  if (bot.persona.catchphrases.length > 0 && rng() < 0.3) {
    return pickOne(bot.persona.catchphrases, rng) ?? NEUTRAL_VOICE.plain[0];
  }
  return pickOne(NEUTRAL_VOICE.plain, rng) ?? 'Well then.';
}
