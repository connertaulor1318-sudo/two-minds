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
  plain: ['A quiet move.', 'I play this square.', 'The position moves on.'],
  capture: ['A piece is captured.', 'That piece was left open.', 'Taken.'],
  check: ['Check.', 'The king is under attack.'],
  mate: ['Checkmate. The game is over.', 'That is mate.'],
  good: ['I am ahead now.', 'The material favours me.'],
  bad: ['I am behind now.', 'This is going badly.'],
  taunt: ['The position is sharp.', 'I think that was a mistake.'],
  blunder: ['That was not the move I wanted.', 'I lost the thread of the position.'],
  fallback: ['I lost track of the position.', 'A simple rule picked this move.'],
  reasons: [
    'it develops a piece',
    'it takes the centre',
    'it looks solid',
    'it gains space',
    'it attacks the king',
  ],
};
