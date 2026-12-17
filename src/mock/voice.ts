import type { MoveRequest, TalkRequest, TalkLine } from '../types/game';
import type { Mood } from '../types/bot';
import { reactionFallbackLine } from '../logic/reaction';
import { NEUTRAL_VOICE } from './voices';

/** Small helpers for the offline Mock voices. No network, no cost. */

const pick = (items: readonly string[], rng: () => number): string =>
  items.length === 0
    ? ''
    : items[Math.min(items.length - 1, Math.floor(rng() * items.length))] ?? items[0];

const cleanName = (name: string | undefined): string => (name ?? '').trim();

const lastOpponentLine = (conversation: readonly TalkLine[], own: 'w' | 'b'): TalkLine | null => {
  for (let index = conversation.length - 1; index >= 0; index -= 1) {
    const line = conversation[index];
    if (line && line.side !== own) return line;
  }
  return null;
};

const OPENERS = [
  'The board is set. Bring your best.',
  'Let us find out who you are today.',
  'I have been waiting for this one.',
];

const REPLY_OPENERS = [
  'I heard you.',
  'Big words.',
  'Keep talking.',
  'We will see about that.',
  'Noted.',
];

const QUIET_LINES = [
  'Your move gave me something to chew on.',
  'I have an answer for that.',
  'Let us see where this goes.',
  'The centre is starting to smell like mine.',
  'Careful now.',
];

const CAPTURE_LINES = [
  'That piece was standing in the wrong place.',
  'Thank you for leaving that one out.',
  'I will take that as a gift.',
  'That one is mine now.',
];

const CHECK_LINES = [
  'Your king is feeling a draught.',
  'Look behind you.',
  'The king would like a word.',
];

const GOOD_LINES = [
  'The board is starting to lean my way.',
  'I like the look of this.',
  'Something is working today.',
];

const BAD_LINES = [
  'I have been better. I am still here.',
  'That stings. I am not done.',
  'Not the turn I wanted.',
];

const MOOD_LINES: Record<Mood, string[]> = {
  calm: ['Steady as she goes.', 'One move at a time.'],
  confident: ['I can feel it turning.', 'This is coming together.'],
  cocky: ['Is that all you have?', 'You make this easy.'],
  tilted: ['Oh, come on.', 'That is it. No more manners.'],
  desperate: ['I need something. Anything.', 'Now or never.'],
  resigned: ['Well. The board has spoken.', 'I will see this out.'],
};

/** The line the Mock mind says with its move. It answers the opponent when it can. */
export function mockMoveSay(request: MoveRequest, move: { san: string; capture: boolean; check: boolean }, rng: () => number): string {
  const opponentName = cleanName(request.opponent?.name ?? request.opponentName);
  const lastOpp = lastOpponentLine(request.conversation ?? [], request.side);
  const materialDiff = request.material.own - request.material.theirs;

  let event: string;
  if (move.san.includes('#')) event = 'That is mate.';
  else if (move.capture) event = pick(CAPTURE_LINES, rng);
  else if (move.check) event = pick(CHECK_LINES, rng);
  else if (materialDiff >= 3) event = pick(GOOD_LINES, rng);
  else if (materialDiff <= -3) event = pick(BAD_LINES, rng);
  else event = pick(QUIET_LINES, rng);

  const moodLine = rng() < 0.3 ? ` ${pick(MOOD_LINES[request.mood], rng)}` : '';

  if (lastOpp) {
    const opener = pick(REPLY_OPENERS, rng);
    const name = opponentName ? `${opponentName}, ` : '';
    return `${name}${opener.charAt(0).toLowerCase()}${opener.slice(1)} ${event.charAt(0).toLowerCase()}${event.slice(1)}${moodLine}`.slice(0, 200);
  }

  if ((request.conversation ?? []).length === 0) {
    const opener = pick(OPENERS, rng);
    return `${opponentName ? `${opponentName}. ` : ''}${opener}`.slice(0, 200);
  }

  return `${event}${moodLine}`.slice(0, 200);
}

/** An opening, closing, chat or reaction line for the Mock mind. */
export function mockTalkLine(request: TalkRequest, rng: () => number): string {
  const opp = cleanName(request.opponent.name) || 'friend';
  const lastOpp = lastOpponentLine(request.conversation, request.side);

  if (request.kind === 'reaction' && request.trigger) {
    // Use the real event facts, with the persona's own words.
    const base = reactionFallbackLine(request.trigger, request.persona);
    const flavor =
      request.mood === 'tilted' || request.mood === 'desperate'
        ? pick([' I am not done yet.', ' Keep your guard up.'], rng)
        : request.mood === 'cocky' || request.mood === 'confident'
          ? pick([' I like this.', ' The board agrees with me.'], rng)
          : '';
    const line = `${base}${flavor}`.replace(/\s+/g, ' ').trim();
    return line.length > 240 ? `${line.slice(0, 237).trim()}...` : line;
  }

  if (request.kind === 'chat') {
    const msg = (request.humanMessage ?? '').trim();
    const own = request.persona;
    const asksQuestion = msg.includes('?');
    const reply = asksQuestion
      ? pick(['Good question. I will answer on the board.', 'Ask me again after my next move.'], rng)
      : pick(['I hear you.', 'You talk while you play. I respect that.', 'Keep talking. I am listening.'], rng);
    const voice = cleanName(own.whenWinning || own.onCapture || own.tagline || own.voice);
    const tail = voice && rng() < 0.5 ? ` ${voice}` : '';
    const line = `${reply}${tail}`.replace(/\s+/g, ' ').trim();
    return line.length > 240 ? `${line.slice(0, 237).trim()}...` : line;
  }

  if (request.kind === 'opening') {
    if (request.side === 'w') {
      return `${opp}${rng() < 0.5 ? ',' : '.'} ${pick(
        [
          'you look calm for someone about to lose.',
          'I hope you brought more than book moves.',
          'Good board. Bad day for you.',
        ],
        rng,
      )}`;
    }
    if (lastOpp) {
      return `${opp}, ${pick(
        [
          'big words. The board will answer.',
          'I heard you. I will still take your queen.',
          'keep talking. I like an opponent with noise.',
        ],
        rng,
      )}`;
    }
    return `${pick(OPENERS, rng)}`;
  }

  const draw = request.situation.toLowerCase().includes('draw');
  const iWon = request.situation.toLowerCase().includes(`${cleanName(request.persona.name).toLowerCase()} wins`);
  if (draw) {
    return request.side === 'w'
      ? `${opp}, neither of us found the win. Good game.`
      : `${opp}, I will take the half point and the rematch.`;
  }
  if (!iWon) {
    return `${opp}, good game. ${pick(['You earned that one.', 'The board told the truth today.', 'I will want a rematch.'], rng)}`;
  }
  return `${opp}, ${pick(
    ['that was a real game.', 'you made me work for it.', 'same time next week?'],
    rng,
  )}`;
}

/** A fallback line when a real model cannot talk and the Mock voice is the right stand-in. */
export function neutralMoveLine(): string {
  return pick(NEUTRAL_VOICE.plain, Math.random);
}
