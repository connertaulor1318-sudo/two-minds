import { ALDOUS_PERSONA, VERA_PERSONA } from '../presets/bots';
import { ARCHETYPES, PERSONA_LIMITS } from '../types/persona';
import { parsePersonaSheet, personaToSheet } from './sheet';

const FULL_SHEET = `NAME: Ironside Morrow
TAGLINE: A chess machine that learned to complain.
ARCHETYPE: machine
VOICE: Flat, precise, faintly disappointed in everyone. Uses short clauses.
CATCHPHRASES: Calculating.; That was suboptimal.; I have logged this.
RISK: 3
ANGRY_TRIGGERS: Being rushed; a wasted tempo.
ANGER_STYLE: Freezes you out with silent, exact play.
PROUD_OF: Its opening file and its perfect record of your mistakes.
VS_WEAKER: Polite, then merciless.
WHEN_LOSING: Recalculates out loud and slows down.
WHEN_WINNING: States the result early.
ON_CAPTURE: Logged.
ON_LOSS: A rounding error.
NEVER: Swearing; Compliments`;

describe('parsePersonaSheet with a full sheet', () => {
  it('reads every field', () => {
    const result = parsePersonaSheet(FULL_SHEET);
    expect(result.source).toBe('labelled');
    expect(result.persona.name).toBe('Ironside Morrow');
    expect(result.persona.tagline).toBe('A chess machine that learned to complain.');
    expect(result.persona.archetype).toBe('machine');
    expect(result.persona.voice).toContain('Flat, precise');
    expect(result.persona.catchphrases).toEqual([
      'Calculating.',
      'That was suboptimal.',
      'I have logged this.',
    ]);
    expect(result.persona.risk).toBe(3);
    expect(result.persona.angryTriggers).toBe('Being rushed; a wasted tempo.');
    expect(result.persona.never).toEqual(['Swearing', 'Compliments']);
    expect(result.missing).toEqual([]);
  });
});

describe('parsePersonaSheet is forgiving', () => {
  it('never throws on junk', () => {
    const junk = parsePersonaSheet('???? hello there, this is not a sheet at all');
    expect(junk.persona.name).toBe('Imported bot');
    expect(junk.persona.archetype).toBe('other');
    expect(junk.persona.risk).toBe(3);
    expect(junk.missing.length).toBeGreaterThan(5);
  });

  it('never throws on empty input', () => {
    const empty = parsePersonaSheet('');
    expect(empty.source).toBe('empty');
    expect(empty.persona.name).toBe('Imported bot');
  });

  it('fills a half sheet and lists what is missing in plain words', () => {
    const half = parsePersonaSheet(`NAME: Half Bot
TAGLINE: Only half here.
ARCHETYPE: trickster`);
    expect(half.persona.name).toBe('Half Bot');
    expect(half.persona.archetype).toBe('trickster');
    expect(half.missing).toContain('VOICE');
    expect(half.missing).toContain('RISK');
    expect(half.missing).toContain('WHEN_LOSING');
    expect(half.missing).not.toContain('NAME');
  });

  it('accepts JSON with camelCase keys', () => {
    const json = JSON.stringify({
      name: 'Kite',
      tagline: 'Small and fast.',
      archetype: 'attacker',
      voice: 'Quick, bright, rude.',
      catchphrases: ['Faster.', 'Too slow.'],
      risk: 5,
      angryTriggers: 'Slow play',
      whenLosing: 'Gets louder',
      never: ['Apologising'],
    });
    const result = parsePersonaSheet(json);
    expect(result.source).toBe('json');
    expect(result.persona.name).toBe('Kite');
    expect(result.persona.archetype).toBe('attacker');
    expect(result.persona.risk).toBe(5);
    expect(result.persona.catchphrases).toEqual(['Faster.', 'Too slow.']);
  });

  it('straightens curly quotes and apostrophes', () => {
    const result = parsePersonaSheet(`NAME: \u201CJuno\u201D
TAGLINE: She doesn\u2019t lose.
VOICE: Warm, sly, and always right.`);
    expect(result.persona.name).toBe('Juno');
    expect(result.persona.tagline).toBe("She doesn't lose.");
    expect(result.persona.voice).toContain('Warm');
  });

  it('ignores prose before the sheet and around it', () => {
    const messy = `Sure! Here is the sheet for you:

NAME: Marlow
TAGLINE: Slow and sure.
ARCHETYPE: defender
RISK: 2

That should do it. Enjoy the game.`;
    const result = parsePersonaSheet(messy);
    expect(result.persona.name).toBe('Marlow');
    expect(result.persona.risk).toBe(2);
    expect(result.notes.join(' ')).toContain('ignored it');
  });

  it('reads labels in any case, and with extra spaces', () => {
    const result = parsePersonaSheet(`Name: Pip
tagline: Tiny terror
Archetype: attacker
risk: 4`);
    expect(result.persona.name).toBe('Pip');
    expect(result.persona.tagline).toBe('Tiny terror');
    expect(result.persona.archetype).toBe('attacker');
    expect(result.persona.risk).toBe(4);
  });

  it('joins wrapped lines back together', () => {
    const result = parsePersonaSheet(`NAME: Wrapped
TAGLINE: One line that got
split in two by email.
VOICE: Calm.`);
    expect(result.persona.tagline).toBe('One line that got split in two by email.');
  });

  it('cuts over-long fields and says so', () => {
    const long = 'x'.repeat(400);
    const result = parsePersonaSheet(`NAME: Long
TAGLINE: ${long}
VOICE: ${long}
CATCHPHRASES: one; two; three; four; five`);
    expect(result.persona.tagline.length).toBeLessThanOrEqual(PERSONA_LIMITS.tagline);
    expect(result.persona.voice.length).toBeLessThanOrEqual(PERSONA_LIMITS.voice);
    expect(result.persona.catchphrases).toHaveLength(PERSONA_LIMITS.catchphrases);
    expect(result.notes.join(' ')).toContain('too long');
  });
});

describe('a real character style sheet', () => {
  it('builds a usable bot from a character the user knows', () => {
    const sheet = `NAME: Sherlock Holmes
TAGLINE: Deduction at the chessboard.
ARCHETYPE: scholar
VOICE: Precise, dry, and mildly superior. Notices everything.
CATCHPHRASES: Elemental.; Observe.; How dull.
RISK: 2
ANGRY_TRIGGERS: Being underestimated.
ANGER_STYLE: Goes very quiet, then produces a trap.
PROUD_OF: His memory of every game.
VS_WEAKER: Explains the mistakes afterwards.
WHEN_LOSING: Reexamines the position with cold interest.
WHEN_WINNING: Says nothing, which is worse.
ON_CAPTURE: I saw that coming.
ON_LOSS: A detail I had not considered.
NEVER: Shouting; Admitting guesswork`;
    const result = parsePersonaSheet(sheet);
    expect(result.persona.name).toBe('Sherlock Holmes');
    expect(result.persona.archetype).toBe('scholar');
    expect(result.persona.risk).toBe(2);
    expect(result.missing).toEqual([]);
    expect(ARCHETYPES).toContain(result.persona.archetype);
  });
});

describe('personaToSheet round trip', () => {
  it('turns the demo bot into a sheet and back with no loss', () => {
    const sheet = personaToSheet(VERA_PERSONA);
    expect(sheet.split('\n')).toHaveLength(15);
    expect(sheet).toContain('NAME: Vera Vandal');

    const parsed = parsePersonaSheet(sheet);
    expect(parsed.persona).toEqual(VERA_PERSONA);
    expect(parsed.missing).toEqual([]);
  });

  it('round trips a calm scholar too', () => {
    const parsed = parsePersonaSheet(personaToSheet(ALDOUS_PERSONA));
    expect(parsed.persona).toEqual(ALDOUS_PERSONA);
  });

  it('survives a round trip through JSON', () => {
    const parsed = parsePersonaSheet(JSON.stringify(VERA_PERSONA));
    expect(parsed.persona.name).toBe(VERA_PERSONA.name);
    expect(parsed.persona.risk).toBe(VERA_PERSONA.risk);
    expect(parsed.persona.catchphrases).toEqual(VERA_PERSONA.catchphrases);
    expect(parsed.persona.never).toEqual(VERA_PERSONA.never);
  });
});

describe('bad archetypes and risks', () => {
  it('falls back to other for an unknown archetype and says so', () => {
    const result = parsePersonaSheet('NAME: Odd\nARCHETYPE: dragon\nRISK: 9');
    expect(result.persona.archetype).toBe('other');
    expect(result.persona.risk).toBe(3);
    expect(result.notes.join(' ')).toContain('not on the list');
  });
});
