import { PERSONA_LIMITS, blankPersona, type Persona, type Risk } from '../types/persona';
import {
  BANNER_IDS,
  PROFILE_LIMITS,
  type BannerStyle,
  type CharacterProfile,
} from '../types/profile';

export type SheetSource = 'labelled' | 'json' | 'empty';

export interface SheetParse {
  persona: Persona;
  /** Profile fields found in the sheet. Missing ones stay undefined. */
  profile: Partial<CharacterProfile>;
  source: SheetSource;
  /** Field labels the sheet did not give us, in plain words. */
  missing: string[];
  /** Plain sentences about what the app had to fix or fill in. */
  notes: string[];
}

type PersonaField = keyof Persona;
type ProfileField = keyof CharacterProfile;

/** Map of every label we accept, so extra names still land in the right field. */
const LABELS: Record<string, PersonaField> = {
  NAME: 'name',
  MIND_NAME: 'name',
  BOT_NAME: 'name',
  TAGLINE: 'tagline',
  VOICE: 'voice',
  VOICE_AND_SPEECH_STYLE: 'voice',
  SPEECH: 'voice',
  SPEECH_STYLE: 'speechStyle',
  TEMPERAMENT: 'temperament',
  HUMOUR: 'humour',
  HUMOR: 'humour',
  FEARS: 'fears',
  CHESS_STYLE: 'chessStyle',
  PLAY_STYLE: 'chessStyle',
  CATCHPHRASES: 'catchphrases',
  CATCHPHRASE: 'catchphrases',
  RISK: 'risk',
  RISK_APPETITE: 'risk',
  ANGRY_TRIGGERS: 'angryTriggers',
  TRIGGERS: 'angryTriggers',
  ANGER_TRIGGERS: 'angryTriggers',
  ANGER_STYLE: 'angerStyle',
  ANGER: 'angerStyle',
  PROUD_OF: 'proudOf',
  PROUD: 'proudOf',
  VS_WEAKER: 'vsWeaker',
  AGAINST_WEAKER: 'vsWeaker',
  WEAKER: 'vsWeaker',
  WHEN_LOSING: 'whenLosing',
  LOSING: 'whenLosing',
  WHEN_WINNING: 'whenWinning',
  WINNING: 'whenWinning',
  ON_CAPTURE: 'onCapture',
  CAPTURE: 'onCapture',
  ON_LOSS: 'onLoss',
  LOSS: 'onLoss',
  NEVER: 'never',
  NEVER_SAY: 'never',
  FORBIDDEN: 'never',
};

const PROFILE_LABELS: Record<string, ProfileField> = {
  TITLE: 'title',
  BIO: 'bio',
  MOTTO: 'motto',
  BANNER: 'banner',
  LIKES: 'likes',
  DISLIKES: 'dislikes',
  NOTES: 'notes',
  MOOD_NOTE: 'moodNote',
};

/** The original fourteen fields. They are the ones we report as missing. */
const FIELD_LABELS: { key: PersonaField; label: string }[] = [
  { key: 'name', label: 'NAME' },
  { key: 'tagline', label: 'TAGLINE' },
  { key: 'voice', label: 'VOICE' },
  { key: 'catchphrases', label: 'CATCHPHRASES' },
  { key: 'risk', label: 'RISK' },
  { key: 'angryTriggers', label: 'ANGRY_TRIGGERS' },
  { key: 'angerStyle', label: 'ANGER_STYLE' },
  { key: 'proudOf', label: 'PROUD_OF' },
  { key: 'vsWeaker', label: 'VS_WEAKER' },
  { key: 'whenLosing', label: 'WHEN_LOSING' },
  { key: 'whenWinning', label: 'WHEN_WINNING' },
  { key: 'onCapture', label: 'ON_CAPTURE' },
  { key: 'onLoss', label: 'ON_LOSS' },
  { key: 'never', label: 'NEVER' },
];

/** Straighten curly quotes and drop code fences, so a messy paste still reads. */
function normalize(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/```[a-zA-Z]*\n?/g, '')
    .trim();
}

const clean = (value: string): string =>
  value
    .replace(/\*\*/g, '')
    .replace(/^[-*•\s]+/, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const normaliseLabel = (label: string): string =>
  label
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

function splitList(value: string): string[] {
  const parts = value
    .split(/[;|]/)
    .map((part) => clean(part))
    .filter((part) => part.length > 0);
  if (parts.length <= 1) {
    return value
      .split(',')
      .map((part) => clean(part))
      .filter((part) => part.length > 0);
  }
  return parts;
}

function parseRisk(value: string, notes: string[]): Risk {
  const match = value.match(/([1-5])/);
  if (match) return Number(match[1]) as Risk;
  if (value.trim().length > 0) {
    notes.push('RISK needs a number from 1 to 5, so I used 3.');
  }
  return 3;
}

function parseBanner(value: string): BannerStyle | undefined {
  const key = value.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (key.includes('check')) return 'checker';
  const found = BANNER_IDS.find((id) => id === key);
  return found;
}

function clip(value: string, max: number, label: string, notes: string[]): string {
  const trimmed = clean(value);
  if (trimmed.length <= max) return trimmed;
  notes.push(`${label} was too long, so I cut it to ${max} characters.`);
  const cut = trimmed.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return lastSpace > max * 0.6 ? cut.slice(0, lastSpace).trim() : cut.trim();
}

function clipList(
  values: string[],
  maxItems: number,
  maxLength: number,
  label: string,
  notes: string[],
): string[] {
  const clipped = values
    .map((value) => clean(value).slice(0, maxLength).trim())
    .filter((value) => value.length > 0);
  if (clipped.length > maxItems) {
    notes.push(`${label} had ${clipped.length} items, so I kept the first ${maxItems}.`);
  }
  return clipped.slice(0, maxItems);
}

/** Read the first JSON object inside the text, if there is one. */
function tryJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

const TEXT_FIELDS: PersonaField[] = [
  'name',
  'tagline',
  'voice',
  'speechStyle',
  'temperament',
  'humour',
  'fears',
  'chessStyle',
  'angryTriggers',
  'angerStyle',
  'proudOf',
  'vsWeaker',
  'whenLosing',
  'whenWinning',
  'onCapture',
  'onLoss',
];

function fromJson(
  data: Record<string, unknown>,
  notes: string[],
): { persona: Partial<Persona>; profile: Partial<CharacterProfile> } {
  const fields: Record<string, unknown> = {};
  const profile: Record<string, unknown> = {};
  for (const [rawKey, rawValue] of Object.entries(data)) {
    const key = normaliseLabel(rawKey);
    const field = LABELS[key];
    if (field) {
      if (field === 'catchphrases' || field === 'never') {
        if (Array.isArray(rawValue)) {
          fields[field] = rawValue.map((item) => String(item));
        } else if (typeof rawValue === 'string') {
          fields[field] = splitList(rawValue);
        }
        continue;
      }
      if (field === 'risk') {
        const numeric = typeof rawValue === 'number' ? String(rawValue) : String(rawValue ?? '');
        fields.risk = parseRisk(numeric, notes);
        continue;
      }
      if (TEXT_FIELDS.includes(field)) fields[field] = String(rawValue ?? '');
      continue;
    }
    const profileField = PROFILE_LABELS[key];
    if (profileField && typeof rawValue === 'string') {
      profile[profileField] = rawValue;
    }
  }
  if (typeof profile.banner === 'string') profile.banner = parseBanner(profile.banner);
  return { persona: fields as Partial<Persona>, profile: profile as Partial<CharacterProfile> };
}

function fromLabelled(
  text: string,
  notes: string[],
): { persona: Partial<Persona>; profile: Partial<CharacterProfile> } {
  const values = new Map<PersonaField, string>();
  const profileValues = new Map<ProfileField, string>();
  const lines = text.split('\n');
  let current: { sheet: 'persona'; key: PersonaField } | { sheet: 'profile'; key: ProfileField } | null = null;

  const append = (raw: string): void => {
    if (!current) return;
    if (current.sheet === 'persona') {
      values.set(current.key, `${values.get(current.key) ?? ''} ${raw}`.trim());
    } else {
      profileValues.set(current.key, `${profileValues.get(current.key) ?? ''} ${raw}`.trim());
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      current = null;
      continue;
    }

    const match = trimmed.match(/^(?:[-*•]\s*)?([A-Za-z][^:\n]{0,40}?)\s*[:：]\s*(.*)$/);
    if (!match) {
      // A wrapped line: add it to the field above.
      if (current && !(current.sheet === 'persona' && current.key === 'risk')) {
        append(trimmed);
      }
      continue;
    }

    const label = normaliseLabel(match[1]);
    const personaField = LABELS[label];
    const profileField = PROFILE_LABELS[label];
    if (!personaField && !profileField) {
      // Prose around the sheet, or a label we do not use: ignore it.
      current = null;
      if (/sheet|mind|character|prompt|here is|sure|of course/i.test(match[1])) {
        notes.push('I found text around the sheet and ignored it.');
      }
      continue;
    }

    current = personaField
      ? { sheet: 'persona', key: personaField }
      : { sheet: 'profile', key: profileField as ProfileField };
    append(match[2] ?? '');
  }

  const fields: Record<string, unknown> = {};
  for (const [field, raw] of values.entries()) {
    if (field === 'risk') {
      fields.risk = parseRisk(raw, notes);
    } else if (field === 'catchphrases' || field === 'never') {
      fields[field] = splitList(raw);
    } else if (TEXT_FIELDS.includes(field)) {
      fields[field] = clean(raw);
    }
  }
  const profile: Record<string, unknown> = {};
  for (const [field, raw] of profileValues.entries()) {
    if (field === 'banner') {
      const banner = parseBanner(raw);
      if (banner) profile.banner = banner;
    } else {
      profile[field] = clean(raw);
    }
  }
  return { persona: fields as Partial<Persona>, profile: profile as Partial<CharacterProfile> };
}

/**
 * Read a pasted sheet. Never throws: junk in, a usable mind out.
 * Accepts the labelled format and JSON.
 */
export function parsePersonaSheet(raw: string): SheetParse {
  const notes: string[] = [];
  const text = raw ? normalize(raw) : '';

  let fields: Partial<Persona> = {};
  let profileFields: Partial<CharacterProfile> = {};
  let source: SheetSource = 'empty';

  if (text.length > 0) {
    try {
      const json = tryJson(text);
      if (json && Object.keys(json).length > 0) {
        const parsed = fromJson(json, notes);
        fields = parsed.persona;
        profileFields = parsed.profile;
        source = 'json';
      } else {
        const parsed = fromLabelled(text, notes);
        fields = parsed.persona;
        profileFields = parsed.profile;
        source = 'labelled';
      }
    } catch {
      fields = {};
      profileFields = {};
      notes.push('I could not read that sheet, so I started a blank mind.');
      source = 'empty';
    }
  }

  const persona: Persona = { ...blankPersona(), ...fields };

  persona.name = clip(persona.name, PERSONA_LIMITS.name, 'NAME', notes);
  persona.tagline = clip(persona.tagline, PERSONA_LIMITS.tagline, 'TAGLINE', notes);
  persona.voice = clip(persona.voice, PERSONA_LIMITS.voice, 'VOICE', notes);
  persona.speechStyle = clip(persona.speechStyle ?? '', PERSONA_LIMITS.speechStyle, 'SPEECH_STYLE', notes);
  persona.temperament = clip(persona.temperament ?? '', PERSONA_LIMITS.temperament, 'TEMPERAMENT', notes);
  persona.humour = clip(persona.humour ?? '', PERSONA_LIMITS.humour, 'HUMOUR', notes);
  persona.fears = clip(persona.fears ?? '', PERSONA_LIMITS.fears, 'FEARS', notes);
  persona.chessStyle = clip(persona.chessStyle ?? '', PERSONA_LIMITS.chessStyle, 'CHESS_STYLE', notes);
  persona.angryTriggers = clip(persona.angryTriggers, PERSONA_LIMITS.field, 'ANGRY_TRIGGERS', notes);
  persona.angerStyle = clip(persona.angerStyle, PERSONA_LIMITS.field, 'ANGER_STYLE', notes);
  persona.proudOf = clip(persona.proudOf, PERSONA_LIMITS.field, 'PROUD_OF', notes);
  persona.vsWeaker = clip(persona.vsWeaker, PERSONA_LIMITS.field, 'VS_WEAKER', notes);
  persona.whenLosing = clip(persona.whenLosing, PERSONA_LIMITS.field, 'WHEN_LOSING', notes);
  persona.whenWinning = clip(persona.whenWinning, PERSONA_LIMITS.field, 'WHEN_WINNING', notes);
  persona.onCapture = clip(persona.onCapture, PERSONA_LIMITS.field, 'ON_CAPTURE', notes);
  persona.onLoss = clip(persona.onLoss, PERSONA_LIMITS.field, 'ON_LOSS', notes);
  persona.catchphrases = clipList(
    persona.catchphrases,
    PERSONA_LIMITS.catchphrases,
    PERSONA_LIMITS.catchphraseLength,
    'CATCHPHRASES',
    notes,
  );
  persona.never = clipList(persona.never, PERSONA_LIMITS.neverItems, PERSONA_LIMITS.neverLength, 'NEVER', notes);

  // Clean the optional profile fields.
  const profile: Partial<CharacterProfile> = {};
  if (typeof profileFields.title === 'string' && profileFields.title.trim().length > 0) {
    profile.title = clean(profileFields.title).slice(0, PROFILE_LIMITS.title);
  }
  if (typeof profileFields.bio === 'string' && profileFields.bio.trim().length > 0) {
    profile.bio = clean(profileFields.bio).slice(0, PROFILE_LIMITS.bio);
  }
  if (typeof profileFields.motto === 'string' && profileFields.motto.trim().length > 0) {
    profile.motto = clean(profileFields.motto).slice(0, PROFILE_LIMITS.motto);
  }
  if (typeof profileFields.likes === 'string' && profileFields.likes.trim().length > 0) {
    profile.likes = clean(profileFields.likes).slice(0, PROFILE_LIMITS.likes);
  }
  if (typeof profileFields.dislikes === 'string' && profileFields.dislikes.trim().length > 0) {
    profile.dislikes = clean(profileFields.dislikes).slice(0, PROFILE_LIMITS.dislikes);
  }
  if (typeof profileFields.notes === 'string' && profileFields.notes.trim().length > 0) {
    profile.notes = clean(profileFields.notes).slice(0, PROFILE_LIMITS.notes);
  }
  if (typeof profileFields.moodNote === 'string' && profileFields.moodNote.trim().length > 0) {
    profile.moodNote = clean(profileFields.moodNote).slice(0, PROFILE_LIMITS.moodNote);
  }
  if (profileFields.banner) profile.banner = profileFields.banner;

  // Fill the blank fields, and say which ones were blank.
  const supplied = fields as Record<string, unknown>;
  const missing: string[] = [];
  for (const { key, label } of FIELD_LABELS) {
    if (supplied[key] === undefined) {
      missing.push(label);
      continue;
    }
    const value = persona[key];
    const empty = Array.isArray(value) ? value.length === 0 : String(value).trim().length === 0;
    if (empty) missing.push(label);
  }

  if (persona.name.length === 0) {
    persona.name = 'Imported mind';
    notes.push('NAME was empty, so I called it Imported mind.');
  }
  if (persona.tagline.length === 0) {
    persona.tagline = 'A new mind for the board.';
    notes.push('TAGLINE was empty, so I wrote a placeholder.');
  }

  if (source === 'empty' && notes.length === 0) {
    notes.push('There was nothing to read yet.');
  }

  return { persona, profile, source, missing, notes };
}

/** Write a mind back out as the labelled sheet. Used by the tests and by sharing. */
export function personaToSheet(persona: Persona): string {
  const lines = [
    `NAME: ${persona.name}`,
    `TAGLINE: ${persona.tagline}`,
    `VOICE: ${persona.voice}`,
    `SPEECH_STYLE: ${persona.speechStyle}`,
    `TEMPERAMENT: ${persona.temperament}`,
    `HUMOUR: ${persona.humour}`,
    `FEARS: ${persona.fears}`,
    `CHESS_STYLE: ${persona.chessStyle}`,
    `CATCHPHRASES: ${persona.catchphrases.join('; ')}`,
    `RISK: ${persona.risk}`,
    `ANGRY_TRIGGERS: ${persona.angryTriggers}`,
    `ANGER_STYLE: ${persona.angerStyle}`,
    `PROUD_OF: ${persona.proudOf}`,
    `VS_WEAKER: ${persona.vsWeaker}`,
    `WHEN_LOSING: ${persona.whenLosing}`,
    `WHEN_WINNING: ${persona.whenWinning}`,
    `ON_CAPTURE: ${persona.onCapture}`,
    `ON_LOSS: ${persona.onLoss}`,
    `NEVER: ${persona.never.join('; ')}`,
  ];
  return lines.join('\n');
}
