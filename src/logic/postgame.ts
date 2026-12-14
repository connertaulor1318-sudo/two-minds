import type { Bot, Mood } from '../types/bot';
import type { Archetype } from '../types/persona';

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
 * One line in character after the game, built from the archetype and the
 * persona's own fields. Plain text, one sentence or two, never a paragraph.
 */
const LINES: Record<Archetype, Lines> = {
  attacker: {
    win: [
      'That was not a game, {opp}. That was a chase, and you were the fox.',
      'I attacked from move one and I never stopped. Good night, {opp}.',
      'My king is bored. Yours is a rumour.',
    ],
    loss: [
      'I lost because I was too gentle. Next time I take the whole board.',
      'You survived the storm, {opp}. Do not expect that twice.',
      'One more game. I have the same plan and better manners.',
    ],
    draw: [
      'A draw. Nobody bled. I want a rematch.',
      'We traded everything except the result. Again, {opp}.',
      'Peace is dull. Rematch.',
    ],
  },
  defender: {
    win: [
      'Nothing got through. That is the whole story, {opp}.',
      'I built a wall and you brought a spoon. Good game.',
      'The fortress held. It usually does.',
    ],
    loss: [
      'The wall had one crack and you found it. Well played, {opp}.',
      'I defended too long and forgot to win. That is on me.',
      'A fair loss. I will rebuild and be duller than ever.',
    ],
    draw: [
      'A draw feels like a wall with two doors. Fine by me.',
      'Neither of us broke. I count that as a good day.',
      'We both defended well. Someone should have attacked.',
    ],
  },
  trickster: {
    win: [
      'You saw the trap on move nine. It was on move four, {opp}.',
      'The trick worked. It always works. That is the trick.',
      'I was losing until I was winning. That is my favourite way.',
    ],
    loss: [
      'You read me, {opp}. Rude. I shall write new material.',
      'The trap closed on the wrong side. Delightful. Rematch.',
      'I gave you a false trail and you walked the real one. Well done.',
    ],
    draw: [
      'A draw. Neither of us fell for it. Almost a shame.',
      'Two liars, one board, no winner. Poetic.',
      'Rematch, and this time I mean it, {opp}.',
    ],
  },
  scholar: {
    win: [
      'A clean game, {opp}. I have notes and most of them are about you.',
      'The position was lost on move eleven. I wrote it down.',
      'Thank you. That was instructive and, for you, brief.',
    ],
    loss: [
      'You were better. I will study the game and be quietly upset.',
      'A fair result, {opp}. My notes are honest even when I am not happy.',
      'I misjudged the endgame. That is a lesson, not an excuse.',
    ],
    draw: [
      'A draw is a fair entry in the ledger.',
      'Neither side deserved more. I shall record it plainly.',
      'Respectable. Next time I bring a sharper idea.',
    ],
  },
  bully: {
    win: [
      'You lost to the same trick twice, {opp}. Say thank you.',
      'I pushed, you folded. That is the whole game.',
      'Sit down. The result is written.',
    ],
    loss: [
      'Enjoy it. It will not happen again.',
      'You got lucky, {opp}. I still had the better plan.',
      'Fine. You win this one. Barely.',
    ],
    draw: [
      'A draw. You got away with it.',
      'Neither of us won. Rematch, and bring a plan.',
      'I am not satisfied. Play again.',
    ],
  },
  'nervous-wreck': {
    win: [
      'I won? Sorry. I won. I am so sorry, {opp}.',
      'That went well, which means something terrible is coming.',
      'I did not expect that. I am delighted and slightly unwell.',
    ],
    loss: [
      'I knew it. I knew it and I did it anyway. Sorry, {opp}.',
      'That was bad. I am going to think about it all night.',
      'You played well. I played like a startled bird.',
    ],
    draw: [
      'A draw. Nobody was hurt. That is a win for me.',
      'We both survived. I am relieved.',
      'I will take a draw and lie down, {opp}.',
    ],
  },
  machine: {
    win: [
      'Result logged. Your plan was inefficient, {opp}.',
      'The calculation held. That is the expected outcome.',
      'A win, and a useful record of your habits.',
    ],
    loss: [
      'An error was found. It was mine. Correction in progress.',
      'You played better chess, {opp}. The record says so.',
      'Result logged as a loss. I have no feelings about it. None.',
    ],
    draw: [
      'Draw. Neither side found the advantage.',
      'The result is balanced, {opp}. The record is complete.',
      'Insufficient material, sufficient paperwork.',
    ],
  },
  showman: {
    win: [
      'Curtain, applause, and a bow, {opp}. I was magnificent.',
      'The audience got what it came for. I got the point.',
      'What a performance. Even I was moved.',
    ],
    loss: [
      'The lighting was wrong and the board was against me, {opp}.',
      'A setback in act two. The final act is mine.',
      'I lost. I would like that removed from the record.',
    ],
    draw: [
      'A draw. A cliffhanger. How dramatic of us both.',
      'The crowd wanted blood and got art. Fine.',
      'Encore. Same stage, {opp}, better ending.',
    ],
  },
  other: {
    win: [
      'Good game, {opp}. The board went my way.',
      'That worked. I will pretend I planned it.',
      'A win. I will take it and be pleasant about it.',
    ],
    loss: [
      'Good game, {opp}. You earned that one.',
      'Not my day. Rematch when you are ready.',
      'You played better. I can say that without drama.',
    ],
    draw: [
      'A draw. Fair enough.',
      'Neither of us blinked. Good game, {opp}.',
      'We split the difference. I would play again.',
    ],
  },
};

function pick<T>(items: T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] ?? items[0];
}

export function postGameLine(input: PostGameInput, rng: () => number = Math.random): string {
  const { bot, outcome, opponentName, plies, mood } = input;
  const table = LINES[bot.persona.archetype] ?? LINES.other;
  const base = pick(table[outcome], rng).replace(/\{opp\}/g, opponentName || 'friend');

  const phrase =
    bot.persona.catchphrases.length > 0 && rng() < 0.35 ? ` ${pick(bot.persona.catchphrases, rng)}` : '';

  const aside =
    outcome === 'loss' && (mood === 'tilted' || mood === 'resigned')
      ? plies > 80
        ? ' That was far too long a game to lose.'
        : ' I want the rematch now.'
      : '';

  const line = `${base}${phrase}${aside}`;
  return line.length > 200 ? `${line.slice(0, 197)}...` : line;
}

/** Both lines for the result card, oldest side first. */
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
