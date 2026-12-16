import { PERSONA_LIMITS, blankPersona, type Persona, type Risk } from '../types/persona';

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
  MIND_NAME: 'name',
  BOT_NAME: 'name',
  TAGLINE: 'tagline',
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

/** Labels that belong to the old v1 sheet and are ignored without a warning. */
const IGNORED_LABELS = new Set(['ARCHETYPE', 'TYPE']);

const FIELD_LABELS: { key: keyof Persona; label: string }[] = [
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

const TEXT_FIELDS: (keyof Persona)[] = [
  'name',
  'tagline',
  'voice',
  'angryTriggers',
  'angerStyle',
  'proudOf',
  'vsWeaker',
  'whenLosing',
  'whenWinning',
  'onCapture',
  'onLoss',
];

function fromJson(data: Record<string, unknown>, notes: string[]): Partial<Persona> {
  const fields: Record<string, unknown> = {};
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

    if (TEXT_FIELDS.includes(field)) fields[field] = String(rawValue ?? '');
  }
  return fields as Partial<Persona>;
}

function fromLabelled(text: string, notes: string[]): Partial<Persona> {
  const values = new Map<keyof Persona, string>();
  const lines = text.split('\n');
  let current: keyof Persona | null = null;
  let ignoring = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      current = null;
      ignoring = false;
      continue;
    }

    const match = trimmed.match(/^(?:[-*•]\s*)?([A-Za-z][^:\n]{0,40}?)\s*[:\uFF1A]\s*(.*)$/);
    if (!match) {
      // A wrapped line: add it to the field above.
      if (current && current !== 'risk') {
        values.set(current, `${values.get(current) ?? ''} ${trimmed}`.trim());
      }
      continue;
    }

    const label = normaliseLabel(match[1]);
    if (IGNORED_LABELS.has(label)) {
      current = null;
      ignoring = true;
      continue;
    }
    ignoring = false;
    const field = LABELS[label];
    if (!field) {
      // Prose around the sheet, or an unknown label: ignore it.
      current = null;
      if (/sheet|mind|character|prompt|here is|sure|of course/i.test(match[1])) {
        notes.push('I found text around the sheet and ignored it.');
      }
      continue;
    }

    current = field;
    const rest = match[2] ?? '';
    values.set(field, `${values.get(field) ?? ''} ${rest}`.trim());
  }
  void ignoring;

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
  return fields as Partial<Persona>;
}

/**
 * Read a pasted sheet. Never throws: junk in, a usable mind out.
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
      notes.push('I could not read that sheet, so I started a blank mind.');
      source = 'empty';
    }
  }

  const persona: Persona = { ...blankPersona(), ...fields };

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

  return { persona, source, missing, notes };
}

/** Write a mind back out as the labelled sheet. Used by the tests and by sharing. */
export function personaToSheet(persona: Persona): string {
  const lines = [
    `NAME: ${persona.name}`,
    `TAGLINE: ${persona.tagline}`,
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
