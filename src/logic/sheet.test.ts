import { TEST_PERSONA } from '../testing/fixtures';
import { PERSONA_LIMITS } from '../types/persona';
import { parsePersonaSheet, personaToSheet } from './sheet';

const FULL_SHEET = `NAME: Ironside Morrow
TAGLINE: A quiet mind that complains in writing.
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
    expect(result.persona.tagline).toBe('A quiet mind that complains in writing.');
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

  it('ignores a line with a label the app does not use, without a warning', () => {
    const result = parsePersonaSheet(`${FULL_SHEET.replace('RISK: 3', 'TONE: dry\nRISK: 3')}`);
    expect(result.persona.name).toBe('Ironside Morrow');
    expect(result.persona.risk).toBe(3);
    expect(result.persona).not.toHaveProperty('tone');
    expect(result.notes).toEqual([]);
  });
});

describe('parsePersonaSheet is forgiving', () => {
  it('never throws on junk', () => {
    const junk = parsePersonaSheet('???? hello there, this is not a sheet at all');
    expect(junk.persona.name).toBe('Imported mind');
    expect(junk.persona.risk).toBe(3);
    expect(junk.missing.length).toBeGreaterThan(5);
  });

  it('never throws on empty input', () => {
    const empty = parsePersonaSheet('');
    expect(empty.source).toBe('empty');
    expect(empty.persona.name).toBe('Imported mind');
  });

  it('fills a half sheet and lists what is missing in plain words', () => {
    const half = parsePersonaSheet(`NAME: Half Mind\nTAGLINE: Only half here.`);
    expect(half.persona.name).toBe('Half Mind');
    expect(half.persona.tagline).toBe('Only half here.');
    expect(half.missing).toContain('VOICE');
    expect(half.missing).toContain('RISK');
    expect(half.missing).toContain('WHEN_LOSING');
    expect(half.missing).not.toContain('NAME');
  });

  it('accepts JSON with camelCase keys', () => {
    const json = JSON.stringify({
      name: 'Kite',
      tagline: 'Small and fast.',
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
    expect(result.persona.risk).toBe(5);
    expect(result.persona.catchphrases).toEqual(['Faster.', 'Too slow.']);
    expect(result.persona.angryTriggers).toBe('Slow play');
    expect(result.persona.whenLosing).toBe('Gets louder');
  });

  it('straightens curly quotes and apostrophes', () => {
    const result = parsePersonaSheet(`NAME: \u201CJuno\u201D\nTAGLINE: She doesn\u2019t lose.\nVOICE: Warm, sly, and always right.`);
    expect(result.persona.name).toBe('Juno');
    expect(result.persona.tagline).toBe("She doesn't lose.");
    expect(result.persona.voice).toContain('Warm');
  });

  it('ignores prose before the sheet and around it', () => {
    const messy = `Sure! Here is the sheet for you:\n\nNAME: Marlow\nTAGLINE: Slow and sure.\nRISK: 2\n\nThat should do it. Enjoy the game.`;
    const result = parsePersonaSheet(messy);
    expect(result.persona.name).toBe('Marlow');
    expect(result.persona.risk).toBe(2);
    expect(result.notes.join(' ')).toContain('ignored it');
  });

  it('reads labels in any case, and with extra spaces', () => {
    const result = parsePersonaSheet(`Name: Pip\ntagline: Tiny terror\nrisk: 4`);
    expect(result.persona.name).toBe('Pip');
    expect(result.persona.tagline).toBe('Tiny terror');
    expect(result.persona.risk).toBe(4);
  });

  it('joins wrapped lines back together', () => {
    const result = parsePersonaSheet(`NAME: Wrapped\nTAGLINE: One line that got\nsplit in two by email.\nVOICE: Calm.`);
    expect(result.persona.tagline).toBe('One line that got split in two by email.');
  });

  it('cuts over-long fields and says so', () => {
    const long = 'x'.repeat(400);
    const result = parsePersonaSheet(`NAME: Long\nTAGLINE: ${long}\nVOICE: ${long}\nCATCHPHRASES: one; two; three; four; five`);
    expect(result.persona.tagline.length).toBeLessThanOrEqual(PERSONA_LIMITS.tagline);
    expect(result.persona.voice.length).toBeLessThanOrEqual(PERSONA_LIMITS.voice);
    expect(result.persona.catchphrases).toHaveLength(PERSONA_LIMITS.catchphrases);
    expect(result.notes.join(' ')).toContain('too long');
  });
});

describe('personaToSheet round trip', () => {
  it('turns a full mind into a sheet and back with no loss', () => {
    const sheet = personaToSheet(TEST_PERSONA);
    expect(sheet.split('\n')).toHaveLength(19);
    expect(sheet).toContain('NAME: Test Mind');
    expect(sheet.split('\n').every((line) => /^[A-Z_]+: /.test(line))).toBe(true);

    const parsed = parsePersonaSheet(sheet);
    expect(parsed.persona).toEqual(TEST_PERSONA);
    expect(parsed.missing).toEqual([]);
  });

  it('survives a round trip through JSON', () => {
    const parsed = parsePersonaSheet(JSON.stringify(TEST_PERSONA));
    expect(parsed.persona.name).toBe(TEST_PERSONA.name);
    expect(parsed.persona.risk).toBe(TEST_PERSONA.risk);
    expect(parsed.persona.catchphrases).toEqual(TEST_PERSONA.catchphrases);
    expect(parsed.persona.never).toEqual(TEST_PERSONA.never);
  });
});

describe('bad risks', () => {
  it('falls back to 3 for a risk outside 1..5 and says so', () => {
    const result = parsePersonaSheet('NAME: Odd\nRISK: 9');
    expect(result.persona.risk).toBe(3);
    expect(result.notes.join(' ')).toContain('RISK');
  });
});

describe('sheet version 2 fields', () => {
  it('reads the new persona and profile fields', () => {
    const result = parsePersonaSheet(
      'NAME: Ember\nSPEECH_STYLE: Fast and clipped.\nTEMPERAMENT: Fiery\nHUMOUR: Dark\nFEARS: Slow play\nCHESS_STYLE: Attacks kings\nTITLE: The Spark\nBIO: A mind that burns bright and fast.\nMOTTO: Strike before they blink.\nBANNER: flame\nLIKES: gambits, noise\nDISLIKES: waiting',
    );
    expect(result.persona.speechStyle).toBe('Fast and clipped.');
    expect(result.persona.temperament).toBe('Fiery');
    expect(result.persona.humour).toBe('Dark');
    expect(result.persona.fears).toBe('Slow play');
    expect(result.persona.chessStyle).toBe('Attacks kings');
    expect(result.profile.title).toBe('The Spark');
    expect(result.profile.bio).toBe('A mind that burns bright and fast.');
    expect(result.profile.motto).toBe('Strike before they blink.');
    expect(result.profile.banner).toBe('flame');
    expect(result.profile.likes).toBe('gambits, noise');
    expect(result.profile.dislikes).toBe('waiting');
  });

  it('still reads an old 14-line sheet without profile fields', () => {
    const result = parsePersonaSheet(FULL_SHEET);
    expect(result.persona.name).toBe('Ironside Morrow');
    expect(result.profile).toEqual({});
  });
});
