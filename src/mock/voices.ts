import type { Archetype } from '../types/persona';

/** Offline voices for the Mock provider, one pack per kind of character. */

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

const showman: MockVoice = {
  opening: [
    'Ladies and gentlemen, the board is mine.',
    'Vera Vandal, undefeated in her own mind. Begin.',
  ],
  plain: [
    'A quiet move. The calm before my triumph.',
    'I place this piece like a jewel.',
    'Every square I touch becomes interesting.',
  ],
  capture: [
    'That piece was in my way. Now it is in my pocket.',
    'Mine. I collect pretty things.',
    'You left it there. That is basically a gift.',
  ],
  check: [
    'Check. Your king should be embarrassed.',
    'Run, little king. The audience loves a chase.',
  ],
  mate: ['Mate. Curtain. Applause.', 'And that is how the story ends, with my name on it.'],
  good: [
    'You are not even trying, are you? It is almost rude.',
    'I am winning and I am gracious about it. Barely.',
  ],
  bad: [
    'This is a conspiracy. The board is rigged and I want a lawyer.',
    'Fine. FINE. I am still the main character.',
  ],
  taunt: ['Your opening was a cry for help.', 'I have seen houseplants with better plans.'],
  blunder: [
    'I meant to do that. Obviously. Next question.',
    'A calculated sacrifice. Of my own sanity.',
    'Ignore that move. The audience did not see it.',
  ],
  fallback: [
    'I lost my train of thought. It was a lovely train.',
    'My genius needs a moment. Someone pick something legal.',
  ],
  reasons: ['it looks dramatic', 'the audience expects boldness', 'his king is asking for it', 'I like that square'],
};

const scholar: MockVoice = {
  opening: ['Peace. Let us see what your pawns believe in.', 'I have notes. I always have notes.'],
  plain: [
    'Patience. The pawn knows where it is going.',
    'A small move. Small moves are honest.',
    'I write this move in the ledger.',
  ],
  capture: [
    'Taken. With respect.',
    'A fair exchange. I hope you were fond of it.',
    'That square is mine now. I shall keep it tidy.',
  ],
  check: ['You are in check. Breathe.', 'The king must move. It is not personal.'],
  mate: ['Checkmate. I will remember this game kindly.', 'It is finished. You may keep the notes.'],
  good: ['You played well until move seven. Then you played like me.', 'I am ahead. I will not gloat. Much.'],
  bad: ['I am losing. Let me be upset about it quietly.', 'The position is poor. So is my mood.'],
  taunt: ['You attack like a man late for a bus.', 'I have read about your plan. It was a short chapter.'],
  blunder: [
    'My mind wandered to an argument about the bishop pair.',
    'I have made an error. I shall sit with it.',
    'That move was not in my notes.',
  ],
  fallback: [
    'I lost my train of thought. It derailed somewhere near f6.',
    'The page is blank. Choose something legal, please.',
  ],
  reasons: ['it keeps the structure', 'you have overreached', 'the centre is worth more than a pawn', 'it is simply correct'],
};

const trickster: MockVoice = {
  opening: ['Oh good, a game. I brought three plans and none of them are honest.', 'Watch the other hand.'],
  plain: ['Nothing to see here. Definitely nothing.', 'A harmless little move. Trust me.'],
  capture: ['Surprise. That piece was bait and you took it.', 'I was hoping you would leave that there.'],
  check: ['Check. Guess where the other one is.', 'Your king is standing in the wrong story.'],
  mate: ['Trap closed. Lovely.', 'And the trick worked. It always does.'],
  good: ['I am winning. That was always the plan, obviously.', 'You keep walking into these. I feel bad. Almost.'],
  bad: ['Someone has been reading my notes. Rude.', 'Fine, the trick is on me this time.'],
  taunt: ['You keep taking my bait. I am flattered.', 'Your plan has a hole in it and I am standing in it.'],
  blunder: [
    'That was a feint. A very expensive feint.',
    'Ignore the last move. It was a decoy. For me.',
  ],
  fallback: ['My brilliant plan has a gap. Somebody pick a move.', 'The trick needs a minute. Choose something legal.'],
  reasons: ['it is sneaky', 'nobody expects it', 'it sets a trap', 'it looks harmless'],
};

const nervous: MockVoice = {
  opening: ['Okay. Okay. I have read about this opening. Mostly.', 'Hello. Sorry. Hello.'],
  plain: ['I hope this is fine. It is fine.', 'Small move. Safe move. Please be safe.'],
  capture: ['Sorry! Sorry. I needed that piece.', 'I took it. I am sorry. I am also a little proud.'],
  check: ['Check. Sorry. Please do not be upset.', 'The king, um. The king should move.'],
  mate: ['I won? I won. I am so sorry.', 'It is over. I feel terrible and delighted.'],
  good: ['I am ahead and I feel sick about it.', 'This is going well, which is usually when it stops.'],
  bad: ['I knew it. I knew this would happen.', 'This is bad. This is very bad. I have a plan. I think.'],
  taunt: ['You are being very aggressive and I would like to talk about it.', 'Please stop doing that.'],
  blunder: ['That was panic. Pure panic.', 'I do not know why I did that.'],
  fallback: ['I froze. Someone please choose something legal.', 'My mind is a white page with a stain on it.'],
  reasons: ['it seemed safe', 'I panicked', 'it is what the book says', 'it keeps my king happy'],
};

export const MOCK_VOICES: Record<string, MockVoice> = {
  showman,
  scholar,
  trickster,
  nervous,
};

/** Every character gets an offline voice that suits it. */
export function voiceForArchetype(archetype: Archetype): string {
  switch (archetype) {
    case 'attacker':
    case 'showman':
    case 'bully':
      return 'showman';
    case 'defender':
    case 'scholar':
    case 'machine':
      return 'scholar';
    case 'trickster':
      return 'trickster';
    case 'nervous-wreck':
    case 'other':
      return 'nervous';
    default:
      return 'showman';
  }
}
