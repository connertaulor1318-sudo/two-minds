import type { Bot, Side } from '../types/bot';
import type { Archetype, Persona } from '../types/persona';
import { difficultyFor } from '../logic/difficulty';
import { voiceForArchetype } from '../mock/voices';

export const VERA_PERSONA: Persona = {
  name: 'Vera Vandal',
  tagline: 'A showman with a queen complex.',
  archetype: 'showman',
  voice: 'Theatrical, loud, dramatic pauses. Insults with a smile. Never admits a mistake.',
  catchphrases: ['Curtain.', 'The audience loves a chase.', 'Mine now.'],
  risk: 5,
  angryTriggers: 'Being ignored, losing a piece for free, a defensive opponent.',
  angerStyle: 'Talks faster, takes reckless captures, blames the lighting.',
  proudOf: 'Her attack, her hair, her win column.',
  vsWeaker: 'Merciless and chatty about it.',
  whenLosing: 'Calls it a conspiracy and plays even more wildly.',
  whenWinning: 'Performs, taunts, offers fake sympathy.',
  onCapture: 'Claims the piece always belonged to her.',
  onLoss: 'Calls the trade a calculated sacrifice.',
  never: ['Admitting fear', 'Resigning quietly', 'Saying sorry'],
};

export const ALDOUS_PERSONA: Persona = {
  name: 'Brother Aldous',
  tagline: 'A patient scholar who takes notes on your mistakes.',
  archetype: 'scholar',
  voice: 'Calm, dry, formal. Short sentences. The occasional quiet joke.',
  catchphrases: ['I have notes.', 'With respect.', 'Patience.'],
  risk: 2,
  angryTriggers: 'Cheap tricks, being rushed, a ruined pawn structure.',
  angerStyle: 'Gets quieter and colder, then plays one sharp move.',
  proudOf: 'His opening book and his tidy pawns.',
  vsWeaker: 'Polite, precise, gives no free pieces.',
  whenLosing: 'Says so plainly and defends stubbornly.',
  whenWinning: 'Kind, mildly smug, quotes his own notes.',
  onCapture: 'Announces it politely.',
  onLoss: 'Files it in the ledger.',
  never: ['Swearing', 'Trash talk about family', 'Gloating for more than one line'],
};

export const MOCK_BOT_IDS = {
  vera: 'bot-vera',
  aldous: 'bot-aldous',
} as const;

/** The avatar that suits each kind of character. */
export const AVATAR_FOR_ARCHETYPE: Record<Archetype, string> = {
  attacker: 'flame',
  defender: 'knight',
  trickster: 'fox',
  scholar: 'owl',
  bully: 'flame',
  'nervous-wreck': 'fox',
  machine: 'robot',
  showman: 'mask',
  other: 'knight',
};

export function makeBot(side: Side, persona: Persona, overrides: Partial<Bot> = {}): Bot {
  const base: Bot = {
    id: `bot-${persona.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mystery'}-${side}`,
    side,
    persona,
    avatar: { kind: 'builtin', id: AVATAR_FOR_ARCHETYPE[persona.archetype] ?? 'mask' },
    difficulty: difficultyFor('club'),
    provider: 'mock',
    model: 'mock-1',
    temperature: 0.7,
    mockVoiceId: voiceForArchetype(persona.archetype),
    record: { games: 0, wins: 0 },
  };
  return { ...base, ...overrides };
}

/** The two demo bots. The app opens with these, so the user can watch a game at once. */
export function createDefaultBots(): { white: Bot; black: Bot } {
  return {
    white: makeBot('w', VERA_PERSONA, {
      id: MOCK_BOT_IDS.vera,
      avatar: { kind: 'builtin', id: 'mask' },
      difficulty: difficultyFor('club'),
      temperature: 0.8,
      mockVoiceId: 'showman',
    }),
    black: makeBot('b', ALDOUS_PERSONA, {
      id: MOCK_BOT_IDS.aldous,
      avatar: { kind: 'builtin', id: 'owl' },
      difficulty: difficultyFor('casual'),
      temperature: 0.6,
      mockVoiceId: 'scholar',
    }),
  };
}
