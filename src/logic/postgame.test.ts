import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import type { Persona } from '../types/persona';
import { postGameLine, postGameTalk } from './postgame';

const persona: Persona = {
  ...TEST_PERSONA,
  whenWinning: 'The board agrees with me, {opp}.',
  whenLosing: 'I will find a way back.',
  onLoss: 'A small setback.',
  catchphrases: ['Next.', 'Noted.'],
  never: ['Apologising', 'Crying'],
};
const bot = makeBot({ persona });
const opponent = makeBot({ id: 'opp', persona: { ...TEST_PERSONA, name: 'Other Mind' } });

const noPhrase = () => 0.99;

describe('postGameLine', () => {
  it('says one line for a win', () => {
    const line = postGameLine(
      { bot, outcome: 'win', opponentName: 'Other Mind', plies: 40, mood: 'cocky' },
      noPhrase,
    );
    expect(line.length).toBeGreaterThan(0);
    expect(line.length).toBeLessThanOrEqual(200);
    expect(line).not.toContain('{opp}');
  });

  it('uses the player\'s own winning line when the sheet has one', () => {
    const line = postGameLine(
      { bot, outcome: 'win', opponentName: 'Other Mind', plies: 40, mood: 'calm' },
      () => 0,
    );
    expect(line).toContain('The board agrees with me, Other Mind.');
  });

  it('says one line for a loss', () => {
    const line = postGameLine(
      { bot, outcome: 'loss', opponentName: 'Other Mind', plies: 120, mood: 'tilted' },
      noPhrase,
    );
    expect(line.length).toBeGreaterThan(10);
    expect(line).not.toContain('{opp}');
    expect(line).toContain('too long a game to lose');
  });

  it('says one line for a draw', () => {
    const line = postGameLine(
      { bot, outcome: 'draw', opponentName: 'Other Mind', plies: 60, mood: 'calm' },
      noPhrase,
    );
    expect(line.length).toBeGreaterThan(10);
  });

  it('may use a catchphrase', () => {
    const line = postGameLine(
      { bot, outcome: 'win', opponentName: 'X', plies: 20, mood: 'calm' },
      () => 0,
    );
    expect(line).toContain(persona.catchphrases[0]);
  });

  it('never says a forbidden thing', () => {
    for (let index = 0; index < 20; index += 1) {
      const line = postGameLine(
        { bot, outcome: 'loss', opponentName: 'X', plies: 30, mood: 'desperate' },
        () => index / 20,
      );
      expect(line.toLowerCase()).not.toContain('apologising');
      expect(line.toLowerCase()).not.toContain('crying');
    }
  });

  it('works for a mind with an empty sheet', () => {
    const odd = makeBot({
      id: 'odd',
      persona: {
        ...TEST_PERSONA,
        name: 'Plain',
        whenWinning: '',
        whenLosing: '',
        onCapture: '',
        onLoss: '',
        catchphrases: [],
      },
    });
    const line = postGameLine({ bot: odd, outcome: 'win', opponentName: 'Y', plies: 10, mood: 'calm' });
    expect(line.length).toBeGreaterThan(0);
  });
});

describe('postGameTalk', () => {
  it('gives both sides a line', () => {
    const talk = postGameTalk(
      bot,
      opponent,
      { winner: 'w' },
      40,
      { w: 'cocky', b: 'tilted' },
      noPhrase,
    );
    expect(talk.w.length).toBeGreaterThan(0);
    expect(talk.b.length).toBeGreaterThan(0);
    expect(talk.w).not.toBe(talk.b);
  });

  it('treats no winner as a draw', () => {
    const talk = postGameTalk(bot, opponent, { winner: null }, 30, { w: 'calm', b: 'calm' }, noPhrase);
    expect(talk.w.length).toBeGreaterThan(0);
    expect(talk.b.length).toBeGreaterThan(0);
  });
});
