/**
 * Offline event lines for the Mock provider.
 * These are plain reactions to board events. They are not characters and
 * belong to no pre-made persona. A mind's own catchphrases are added on top.
 */
export interface MockVoice {
  opening: string[];
  plain: string[];
  capture: string[];
  check: string[];
  mate: string[];
  good: string[];
  bad: string[];
  taunt: string[];
  blunder: string[];
  fallback: string[];
  reasons: string[];
}

export const NEUTRAL_VOICE: MockVoice = {
  opening: ['The game begins.', 'Let us play.', 'The board is set.'],
  plain: ['Well then.', 'You have my attention.', 'Let us see where this goes.', 'Interesting.', 'Careful now.'],
  capture: ['That one is mine now.', 'A gift. How kind.', 'You left that one out.'],
  check: ['Your king is feeling a draft.', 'Look behind you.', 'The king would like a word.'],
  mate: ['That is mate.', 'Checkmate. What a game.'],
  good: ['I like the look of this.', 'Something is working today.', 'This is coming together.'],
  bad: ['That stings. I am not done.', 'Not the turn I wanted.', 'I have been better. I am still here.'],
  taunt: ['You make this interesting.', 'Careful now.'],
  blunder: ['That was not what I meant.', 'I lost my way for a moment.'],
  fallback: ['Not what I meant to do.', 'A slip. It happens.'],
  reasons: [
    'it develops a piece',
    'it takes the centre',
    'it looks solid',
    'it gains space',
    'it attacks the king',
  ],
};
