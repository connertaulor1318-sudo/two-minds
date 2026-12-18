import { cleanTalkLine, looksLikeChessPlan } from './talkClean';

describe('looksLikeChessPlan', () => {
  it('flags the line Lunar saw: answering a move and keeping the centre', () => {
    expect(
      looksLikeChessPlan(
        "A bold opening note, You... um, I'll answer with a steady beat and keep the center graceful.",
      ),
    ).toBe(true);
  });

  it('flags other chess plans and engine talk', () => {
    const bad = [
      "I'll answer with a quiet move.",
      'I will develop my knight and control the centre.',
      'Let me play e4 and take the middle.',
      'My next move is to attack your king.',
      'I am going to take your queen.',
      'I have an answer for that.',
      'The position is balanced, so I will defend.',
      'I will keep the center.',
      'I play Nf3 now.',
      'I have a plan for the opening.',
      'The evaluation is in my favour.',
      'Your reply: one or two short sentences in your own voice',
    ];
    bad.forEach((line) => expect(looksLikeChessPlan(line)).toBe(true));
  });

  it('allows natural taunts, jokes and reactions', () => {
    const good = [
      'Back again, Dusk? I kept your seat warm and your pawns cold.',
      'Oh, you are going to be trouble today. I like that.',
      'That stings. I am not done.',
      'A gift. How kind.',
      "Well played. I'll remember this one.",
      'Your king is feeling a draft.',
      'Careful now.',
      'I heard you, and I am still not impressed.',
    ];
    good.forEach((line) => expect(looksLikeChessPlan(line)).toBe(false));
  });
});

describe('cleanTalkLine', () => {
  it('returns an empty line for the bad reply so the engine can fall back', () => {
    expect(
      cleanTalkLine(
        "A bold opening note, You... um, I'll answer with a steady beat and keep the center graceful.",
      ),
    ).toBe('');
  });

  it('removes speaker labels, quotes, markdown and stage directions', () => {
    expect(cleanTalkLine('Dusk: "Oh, you are going to be trouble today."')).toBe(
      'Oh, you are going to be trouble today.',
    );
    expect(cleanTalkLine('- *laughs* You have my attention.')).toBe('You have my attention.');
    expect(cleanTalkLine('\nYou: I hear you.\n')).toBe('I hear you.');
  });

  it('keeps a clean natural line as it is', () => {
    expect(cleanTalkLine('Noted. Bring your best.')).toBe('Noted. Bring your best.');
  });
});
