import type { Bot, Mood } from '../types/bot';

export type Outcome = 'win' | 'loss' | 'draw';

export interface PostGameInput {
  bot: Bot;
  outcome: Outcome;
  opponentName: string;
  plies: number;
  mood: Mood;
}

type Lines = Record<Outcome, string[]>;

/**
 * Neutral lines for after the game. No character is built in: the player's
 * own reactions from the mind's sheet come first when they are filled in.
 */
const NEUTRAL: Lines = {
  win: [
    'A win. Good game, {opp}.',
    'That worked. I will take it, {opp}.',
    'The game went my way. Thank you, {opp}.',
  ],
  loss: [
    'Good game, {opp}. You earned that one.',
    'Not my day. Rematch when you are ready, {opp}.',
    'You played better. I can say that plainly.',
  ],
  draw: [
    'A draw. Fair enough, {opp}.',
    'Neither of us found the win. Good game, {opp}.',
    'We split the difference. I would play again.',
  ],
};

function pick<T>(items: T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] ?? items[0];
}

/** The player's own words for this outcome, if the sheet has them. */
function ownLine(input: PostGameInput): string {
  const { bot, outcome } = input;
  if (outcome === 'win') return bot.persona.whenWinning || bot.persona.onCapture || '';
  if (outcome === 'loss') return bot.persona.whenLosing || bot.persona.onLoss || '';
  return '';
}

export function postGameLine(input: PostGameInput, rng: () => number = Math.random): string {
  const { bot, outcome, opponentName, plies, mood } = input;
  const mine = ownLine(input).trim();
  const base =
    mine.length > 0 && rng() < 0.65
      ? mine
      : pick(NEUTRAL[outcome], rng);

  const filled = base.replace(/\{opp\}/g, opponentName || 'friend');

  const phrase =
    bot.persona.catchphrases.length > 0 && rng() < 0.35
      ? ` ${pick(bot.persona.catchphrases, rng)}`
      : '';

  const aside =
    outcome === 'loss' && (mood === 'tilted' || mood === 'resigned')
      ? plies > 80
        ? ' That was far too long a game to lose.'
        : ' I want the rematch now.'
      : '';

  const line = `${filled}${phrase}${aside}`;
  return line.length > 200 ? `${line.slice(0, 197)}...` : line;
}

/** Both lines for the result card, side first. */
export function postGameTalk(
  white: Bot,
  black: Bot,
  result: { winner: 'w' | 'b' | null },
  plies: number,
  moods: { w: Mood; b: Mood },
  rng: () => number = Math.random,
): { w: string; b: string } {
  const lineFor = (bot: Bot, opponent: Bot, own: 'w' | 'b'): string => {
    const outcome: Outcome =
      result.winner === null ? 'draw' : result.winner === own ? 'win' : 'loss';
    return postGameLine(
      { bot, outcome, opponentName: opponent.persona.name, plies, mood: moods[own] },
      rng,
    );
  };
  return { w: lineFor(white, black, 'w'), b: lineFor(black, white, 'b') };
}
