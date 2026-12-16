import { TEST_PERSONA } from '../testing/fixtures';
import { blankPersona, type Persona } from '../types/persona';
import {
  UNIVERSAL_PERSONA_PROMPT,
  buildPersonaBlock,
  buildSystemPrompt,
  personaLengthLimits,
} from './persona';

const lower = UNIVERSAL_PERSONA_PROMPT.toLowerCase();

describe('the universal persona prompt', () => {
  it('says it is a real chess game on one side', () => {
    expect(lower).toContain('real game of chess');
    expect(lower).toContain('one side');
  });

  it('asks for exactly one legal move from the given list', () => {
    expect(lower).toContain('exactly one move');
    expect(lower).toContain('one of the legal moves given to you');
    expect(lower).toContain('uci');
  });

  it('tells the mind to stay in character, whatever the sheet is like', () => {
    expect(lower).toContain('stay in character');
    expect(lower).toContain('long, short, silly or serious');
  });

  it('says the character can help or hurt but never breaks the rules', () => {
    expect(lower).toContain('can help you or hurt you');
    expect(lower).toContain('never lets you ignore the rules of chess');
  });

  it('says the mind does not know the opponent move in advance', () => {
    expect(lower).toContain("you do not know the opponent's next move before it happens");
  });

  it('sets the voice rules', () => {
    expect(lower).toContain('one or two short sentences');
    expect(lower).toContain('no markdown');
    expect(lower).toContain('in your own voice');
  });

  it('asks for the fixed JSON shape with all four keys', () => {
    expect(UNIVERSAL_PERSONA_PROMPT).toContain('"move"');
    expect(UNIVERSAL_PERSONA_PROMPT).toContain('"say"');
    expect(UNIVERSAL_PERSONA_PROMPT).toContain('"mood"');
    expect(UNIVERSAL_PERSONA_PROMPT).toContain('"reason"');
    expect(lower).toContain('return one json object and nothing else');
  });

  it('lists every allowed mood', () => {
    ['calm', 'confident', 'cocky', 'tilted', 'desperate', 'resigned'].forEach((mood) => {
      expect(lower).toContain(mood);
    });
  });
});

describe('buildPersonaBlock', () => {
  it('includes the filled fields of a real sheet', () => {
    const block = buildPersonaBlock(TEST_PERSONA);
    expect(block).toContain('Name: Test Mind');
    expect(block).toContain('Tagline: A mind for the test bench.');
    expect(block).not.toContain('undefined');
    expect(block).toContain('Voice and speech style:');
    expect(block).toContain('Catchphrases you may use: Next.; Noted.');
    expect(block).toContain('Risk appetite: 3 of 5');
    expect(block).toContain('What makes you angry:');
    expect(block).toContain('When you are losing:');
    expect(block).toContain('You would never say or do: Giving up');
  });

  it('leaves out fields that are empty', () => {
    const sparse: Persona = {
      ...blankPersona(),
      name: 'Blank',
    };
    const block = buildPersonaBlock(sparse);
    expect(block).toContain('Name: Blank');
    expect(block).not.toContain('Tagline:');
    expect(block).not.toContain('Catchphrases');
    expect(block).not.toContain('What makes you angry');
    expect(block).not.toContain('would never');
  });

  it('handles a name that is only spaces', () => {
    expect(buildPersonaBlock({ ...blankPersona(), name: '   ' })).toContain('Name: Unnamed bot');
  });

  it('reads well for a careful sheet too', () => {
    const block = buildPersonaBlock({ ...TEST_PERSONA, risk: 2, voice: 'Calm and dry.' });
    expect(block).toContain('Risk appetite: 2 of 5');
    expect(block).toContain('Voice and speech style: Calm and dry.');
  });
});

describe('buildSystemPrompt', () => {
  it('puts the fixed rules first, then the character', () => {
    const prompt = buildSystemPrompt(TEST_PERSONA);
    expect(prompt.startsWith(UNIVERSAL_PERSONA_PROMPT)).toBe(true);
    expect(prompt).toContain('YOUR CHARACTER SHEET');
    expect(prompt.indexOf('THE RULES OF THE GAME')).toBeLessThan(
      prompt.indexOf('YOUR CHARACTER SHEET'),
    );
  });
});

describe('personaLengthLimits', () => {
  it('states the limits in plain words', () => {
    const text = personaLengthLimits();
    expect(text).toContain('28');
    expect(text).toContain('60');
    expect(text).toContain('200');
    expect(text).toContain('catchphrases');
  });
});
