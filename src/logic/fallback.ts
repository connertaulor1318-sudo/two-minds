import type { Bot } from '../types/bot';
import type { LegalMove } from '../types/game';
import { MOCK_VOICES, voiceForArchetype } from '../mock/voices';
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

const GENERIC_BLUNDER = 'I lost my train of thought. That was not the plan.';
const GENERIC_FALLBACK = 'My mind is blank. Play something legal for me.';

function voiceLines(bot: Bot, key: 'blunder' | 'fallback'): string[] {
  const voiceId = bot.mockVoiceId ?? voiceForArchetype(bot.persona.archetype);
  const voice = MOCK_VOICES[voiceId];
  return voice ? voice[key] : [];
}

/** The in-character admission after the app overrides the bot's move. */
export function blunderLine(bot: Bot, rng: () => number): string {
  const lines = voiceLines(bot, 'blunder');
  return pickOne(lines, rng) ?? GENERIC_BLUNDER;
}

/** The line for when two model calls failed and a rule picked the move. */
export function fallbackLine(bot: Bot, rng: () => number): string {
  const lines = voiceLines(bot, 'fallback');
  return pickOne(lines, rng) ?? GENERIC_FALLBACK;
}
