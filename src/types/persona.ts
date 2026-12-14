/**
 * The character sheet. One persona per bot side.
 * Every field here is also a line in the importable sheet (see src/logic/sheet.ts).
 */

export type Archetype =
  | 'attacker'
  | 'defender'
  | 'trickster'
  | 'scholar'
  | 'bully'
  | 'nervous-wreck'
  | 'machine'
  | 'showman'
  | 'other';

export const ARCHETYPES: readonly Archetype[] = [
  'attacker',
  'defender',
  'trickster',
  'scholar',
  'bully',
  'nervous-wreck',
  'machine',
  'showman',
  'other',
];

export type Risk = 1 | 2 | 3 | 4 | 5;

export interface Persona {
  /** The bot's name. Shown everywhere. */
  name: string;
  /** One line that sums the character up. */
  tagline: string;
  archetype: Archetype;
  /** Voice and speech style. */
  voice: string;
  catchphrases: string[];
  risk: Risk;
  angryTriggers: string;
  angerStyle: string;
  proudOf: string;
  vsWeaker: string;
  whenLosing: string;
  whenWinning: string;
  onCapture: string;
  onLoss: string;
  never: string[];
}

export const PERSONA_LIMITS = {
  name: 28,
  tagline: 60,
  voice: 200,
  catchphrases: 3,
  catchphraseLength: 40,
  field: 200,
  neverItems: 5,
  neverLength: 60,
} as const;

export const DEFAULT_PERSONA: Persona = {
  name: 'New bot',
  tagline: 'A bot with no plan yet.',
  archetype: 'other',
  voice: 'Plain and short.',
  catchphrases: [],
  risk: 3,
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

/** The label used in the plain-text sheet, in sheet order. */
export const PERSONA_SHEET_FIELDS: readonly { label: string; key: keyof Persona }[] = [
  { label: 'NAME', key: 'name' },
  { label: 'TAGLINE', key: 'tagline' },
  { label: 'ARCHETYPE', key: 'archetype' },
  { label: 'VOICE', key: 'voice' },
  { label: 'CATCHPHRASES', key: 'catchphrases' },
  { label: 'RISK', key: 'risk' },
  { label: 'ANGRY_TRIGGERS', key: 'angryTriggers' },
  { label: 'ANGER_STYLE', key: 'angerStyle' },
  { label: 'PROUD_OF', key: 'proudOf' },
  { label: 'VS_WEAKER', key: 'vsWeaker' },
  { label: 'WHEN_LOSING', key: 'whenLosing' },
  { label: 'WHEN_WINNING', key: 'whenWinning' },
  { label: 'ON_CAPTURE', key: 'onCapture' },
  { label: 'ON_LOSS', key: 'onLoss' },
  { label: 'NEVER', key: 'never' },
] as const;
