import {
  ARCHETYPES,
  DEFAULT_PERSONA,
  PERSONA_LIMITS,
  type Archetype,
  type Persona,
  type Risk,
} from '../types/persona';

export type SheetSource = 'labelled' | 'json' | 'empty';

export interface SheetParse {
  persona: Persona;
  source: SheetSource;
  /** Field labels the sheet did not give us, in plain words. */
  missing: string[];
  /** Plain sentences about what the app had to fix or fill in. */
  notes: string[];
}

/** Map of every label we accept, so extra names still land in the right field. */
const LABELS: Record<string, keyof Persona> = {
  NAME: 'name',
  BOT_NAME: 'name',
  TAGLINE: 'tagline',
  ARCHETYPE: 'archetype',
  TYPE: 'archetype',
  VOICE: 'voice',
  VOICE_AND_SPEECH_STYLE: 'voice',
  SPEECH: 'voice',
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

const FIELD_LABELS: { key: keyof Persona; label: string }[] = [
  { key: 'name', label: 'NAME' },
  { key: 'tagline', label: 'TAGLINE' },
  { key: 'archetype', label: 'ARCHETYPE' },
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

const EMPTY_PERSONA: Persona = {
  ...DEFAULT_PERSONA,
  name: '',
  tagline: '',
  voice: '',
  catchphrases: [],
  angryTriggers: '',
  angerStyle: '',
  proudOf: '',
  vsWeaker: '',
  whenLosing: '',
  whenWinning: '',
  onCapture: '',
  onLoss: '',
  never: [],
};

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

function parseArchetype(value: string, notes: string[]): Archetype {
  const key = value
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (key.includes('nervous')) return 'nervous-wreck';
  if ((ARCHETYPES as readonly string[]).includes(key)) return key as Archetype;
  if (value.trim().length > 0) {
    notes.push(`ARCHETYPE "${value.trim()}" is not on the list, so I used other.`);
  }
  return 'other';
}

function parseRisk(value: string, notes: string[]): Risk {
  const match = value.match(/([1-5])/);
  if (match) return Number(match[1]) as Risk;
  if (value.trim().length > 0) {
    notes.push('RISK needs a number from 1 to 5, so I used 3.');
  }
  return 3;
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

function fromJson(data: Record<string, unknown>, notes: string[]): Partial<Persona> {
  const fields: Partial<Persona> = {};
  for (const [rawKey, rawValue] of Object.entries(data)) {
    const key = normaliseLabel(rawKey);
    const field = LABELS[key];
    if (!field) continue;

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

    if (field === 'archetype') {
      fields.archetype = parseArchetype(String(rawValue ?? ''), notes);
      continue;
    }

    if (field === 'name') fields.name = String(rawValue ?? '');
    if (field === 'tagline') fields.tagline = String(rawValue ?? '');
    if (field === 'voice') fields.voice = String(rawValue ?? '');
    if (field === 'angryTriggers') fields.angryTriggers = String(rawValue ?? '');
    if (field === 'angerStyle') fields.angerStyle = String(rawValue ?? '');
    if (field === 'proudOf') fields.proudOf = String(rawValue ?? '');
    if (field === 'vsWeaker') fields.vsWeaker = String(rawValue ?? '');
    if (field === 'whenLosing') fields.whenLosing = String(rawValue ?? '');
    if (field === 'whenWinning') fields.whenWinning = String(rawValue ?? '');
    if (field === 'onCapture') fields.onCapture = String(rawValue ?? '');
    if (field === 'onLoss') fields.onLoss = String(rawValue ?? '');
  }
  return fields;
}

function fromLabelled(text: string, notes: string[]): Partial<Persona> {
  const values = new Map<keyof Persona, string>();
  const lines = text.split('\n');
  let current: keyof Persona | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      current = null;
      continue;
    }

    const match = trimmed.match(/^(?:[-*•]\s*)?([A-Za-z][^:\n]{0,40}?)\s*[:\uFF1A]\s*(.*)$/);
    if (!match) {
      // A wrapped line: add it to the field above.
      if (current && current !== 'risk' && current !== 'archetype') {
        values.set(current, `${values.get(current) ?? ''} ${trimmed}`.trim());
      }
      continue;
    }

    const label = normaliseLabel(match[1]);
    const field = LABELS[label];
    if (!field) {
      // Prose around the sheet, or an unknown label: ignore it.
      current = null;
      if (/sheet|character|prompt|here is|sure|of course/i.test(match[1])) {
        notes.push('I found text around the sheet and ignored it.');
      }
      continue;
    }

    current = field;
    const rest = match[2] ?? '';
    values.set(field, `${values.get(field) ?? ''} ${rest}`.trim());
  }

  const fields: Partial<Persona> = {};
  for (const [field, raw] of values.entries()) {
    if (field === 'risk') {
      fields.risk = parseRisk(raw, notes);
    } else if (field === 'archetype') {
      fields.archetype = parseArchetype(raw, notes);
    } else if (field === 'catchphrases' || field === 'never') {
      fields[field] = splitList(raw);
    } else if (field === 'name') {
      fields.name = clean(raw);
    } else if (field === 'tagline') {
      fields.tagline = clean(raw);
    } else if (field === 'voice') {
      fields.voice = clean(raw);
    } else if (field === 'angryTriggers') {
      fields.angryTriggers = clean(raw);
    } else if (field === 'angerStyle') {
      fields.angerStyle = clean(raw);
    } else if (field === 'proudOf') {
      fields.proudOf = clean(raw);
    } else if (field === 'vsWeaker') {
      fields.vsWeaker = clean(raw);
    } else if (field === 'whenLosing') {
      fields.whenLosing = clean(raw);
    } else if (field === 'whenWinning') {
      fields.whenWinning = clean(raw);
    } else if (field === 'onCapture') {
      fields.onCapture = clean(raw);
    } else if (field === 'onLoss') {
      fields.onLoss = clean(raw);
    }
  }
  return fields;
}

/**
 * Read a pasted sheet. Never throws: junk in, a usable bot out.
 * Accepts the labelled format and JSON.
 */
export function parsePersonaSheet(raw: string): SheetParse {
  const notes: string[] = [];
  const text = raw ? normalize(raw) : '';

  let fields: Partial<Persona> = {};
  let source: SheetSource = 'empty';

  if (text.length > 0) {
    try {
      const json = tryJson(text);
      if (json && Object.keys(json).length > 0) {
        fields = fromJson(json, notes);
        source = 'json';
      } else {
        fields = fromLabelled(text, notes);
        source = 'labelled';
      }
    } catch {
      fields = {};
      notes.push('I could not read that sheet, so I started a blank character.');
      source = 'empty';
    }
  }

  const persona: Persona = {
    ...EMPTY_PERSONA,
    ...fields,
    name: fields.name ?? '',
    tagline: fields.tagline ?? '',
    voice: fields.voice ?? '',
    catchphrases: fields.catchphrases ?? [],
    never: fields.never ?? [],
    risk: fields.risk ?? 3,
    archetype: fields.archetype ?? 'other',
  };

  persona.name = clip(persona.name, PERSONA_LIMITS.name, 'NAME', notes);
  persona.tagline = clip(persona.tagline, PERSONA_LIMITS.tagline, 'TAGLINE', notes);
  persona.voice = clip(persona.voice, PERSONA_LIMITS.voice, 'VOICE', notes);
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
    persona.name = 'Imported bot';
    notes.push('NAME was empty, so I called it Imported bot.');
  }
  if (persona.tagline.length === 0) {
    persona.tagline = 'A freshly imported character.';
    notes.push('TAGLINE was empty, so I wrote a placeholder.');
  }

  if (source === 'empty' && notes.length === 0) {
    notes.push('There was nothing to read yet.');
  }

  return { persona, source, missing, notes };
}

/** Write a bot back out as the labelled sheet. Used by the tests and by sharing. */
export function personaToSheet(persona: Persona): string {
  const lines = [
    `NAME: ${persona.name}`,
    `TAGLINE: ${persona.tagline}`,
    `ARCHETYPE: ${persona.archetype}`,
    `VOICE: ${persona.voice}`,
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
