import { parseMoveReply } from './reply';

const legal = ['e2e4', 'g1f3', 'd2d4'];

describe('parseMoveReply', () => {
  it('accepts a clean reply', () => {
    const result = parseMoveReply(
      '{"move":"e2e4","say":"Watch this.","mood":"cocky","reason":"the centre is mine"}',
      legal,
      'calm',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reply.move).toBe('e2e4');
      expect(result.reply.mood).toBe('cocky');
      expect(result.reply.say).toBe('Watch this.');
      expect(result.reply.reason).toBe('the centre is mine');
    }
  });

  it('finds the JSON inside prose or a code fence', () => {
    const raw = 'Sure thing!\n```json\n{"move":"g1f3","say":"Hello.","mood":"calm","reason":"develop"}\n```';
    const result = parseMoveReply(raw, legal, 'calm');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.reply.move).toBe('g1f3');
  });

  it('is case tolerant about the move', () => {
    const result = parseMoveReply('{"move":"E2E4","say":"x","mood":"calm","reason":"y"}', legal, 'calm');
    expect(result.ok).toBe(true);
  });

  it('rejects a move that is not in the legal list', () => {
    const result = parseMoveReply('{"move":"a1a8","say":"x","mood":"calm","reason":"y"}', legal, 'calm');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('not one of the legal moves');
  });

  it('rejects prose with no JSON', () => {
    const result = parseMoveReply('I would rather not.', legal, 'calm');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('not a JSON object');
  });

  it('rejects a reply with no move field', () => {
    const result = parseMoveReply('{"say":"hello"}', legal, 'calm');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('no "move"');
  });

  it('keeps the current mood when the mood value is unknown', () => {
    const result = parseMoveReply('{"move":"d2d4","mood":"furious","say":"x","reason":"y"}', legal, 'tilted');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.reply.mood).toBe('tilted');
  });

  it('fills in a missing line and reason', () => {
    const result = parseMoveReply('{"move":"d2d4","mood":"calm"}', legal, 'calm');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reply.say.length).toBeGreaterThan(0);
      expect(result.reply.reason.length).toBeGreaterThan(0);
    }
  });

  it('reads the object inside a JSON array', () => {
    const result = parseMoveReply('[{"move":"e2e4","say":"x","mood":"calm","reason":"y"}]', legal, 'calm');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.reply.move).toBe('e2e4');
  });

  it('cleans a chess-plan say so it never reaches the player', () => {
    const result = parseMoveReply(
      JSON.stringify({
        move: 'e2e4',
        say: "A bold opening note, You... um, I'll answer with a steady beat and keep the center graceful.",
        mood: 'calm',
        reason: 'quiet opening',
      }),
      legal,
      'calm',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reply.say).toBe('');
      expect(result.reply.move).toBe('e2e4');
    }
  });

  it('cleans labels and quotes from a natural say', () => {
    const result = parseMoveReply(
      JSON.stringify({ move: 'g1f3', say: 'Dusk: "Oh, you are trouble today."', mood: 'calm', reason: 'x' }),
      legal,
      'calm',
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.reply.say).toBe('Oh, you are trouble today.');
  });
});
