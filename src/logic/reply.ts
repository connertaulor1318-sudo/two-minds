import { MOODS, type Mood } from '../types/bot';
import type { ModelReply } from '../types/game';
import { cleanTalkLine } from './talkClean';

export type ParseResult =
  | { ok: true; reply: ModelReply }
  | { ok: false; error: string };

/** Pull the first JSON object out of a model reply that may have prose around it. */
export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const text = raw.trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Validate one model reply. The move must be a UCI string from the legal list.
 * The mood must be one of the six fixed moods; a wrong mood falls back to the
 * current mood instead of failing the whole reply.
 */
export function parseMoveReply(
  raw: string,
  legalUcis: readonly string[],
  currentMood: Mood,
): ParseResult {
  const data = extractJsonObject(raw);
  if (!data) return { ok: false, error: 'The reply was not a JSON object.' };

  const move = asText(data.move).toLowerCase();
  if (!move) return { ok: false, error: 'The reply had no "move" field.' };

  const legal = legalUcis.map((uci) => uci.toLowerCase());
  if (!legal.includes(move)) {
    return {
      ok: false,
      error: `"${move}" is not one of the legal moves: ${legal.join(', ')}.`,
    };
  }

  const moodRaw = asText(data.mood).toLowerCase();
  const mood = (MOODS as readonly string[]).includes(moodRaw) ? (moodRaw as Mood) : currentMood;

  const rawSay = asText(data.say);
  // A missing say gets a plain line. A reply that narrates a chess plan is
  // cleaned to nothing, so the engine can use a natural fallback line.
  const say = rawSay.length === 0 ? 'No comment.' : cleanTalkLine(rawSay);
  const reason = asText(data.reason) || 'No reason given.';

  return { ok: true, reply: { move, say, mood, reason } };
}

/**
 * The exact JSON shape the model must return. Used by the prompt and by the
 * retry note, so both always agree.
 */
export const REPLY_SHAPE =
  '{"move":"e2e4","say":"short table talk only, never a chess plan","mood":"calm","reason":"private note for the move list"}';
