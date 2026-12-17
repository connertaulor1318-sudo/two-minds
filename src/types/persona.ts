/**
 * The character sheet. One persona per mind.
 * Every field here is also a line in the importable sheet (see src/logic/sheet.ts).
 * There are no built-in personas: the player writes each mind.
 */

export type Risk = 1 | 2 | 3 | 4 | 5;

export interface Persona {
  /** The mind's name. Shown everywhere. */
  name: string;
  /** One line that sums this mind up. */
  tagline: string;
  /** Voice and speech style. */
  voice: string;
  /** Pace, slang, favourite words, formality. */
  speechStyle: string;
  /** Warm, cold, chaotic, proud… */
  temperament: string;
  /** What the mind finds funny, or how dry it is. */
  humour: string;
  /** What the mind is afraid of or hates in a game. */
  fears: string;
  /** How the character likes to play: gambits, quiet builds, attacks, trades. */
  chessStyle: string;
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
  speechStyle: 200,
  temperament: 120,
  humour: 120,
  fears: 120,
  chessStyle: 200,
  catchphrases: 3,
  catchphraseLength: 40,
  field: 200,
  neverItems: 5,
  neverLength: 60,
} as const;

/** A blank sheet. It has no name and no style until the player fills it. */
export function blankPersona(): Persona {
  return {
    name: '',
    tagline: '',
    voice: '',
    speechStyle: '',
    temperament: '',
    humour: '',
    fears: '',
    chessStyle: '',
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
}

export const DEFAULT_PERSONA: Persona = blankPersona();

/** The label used in the plain-text sheet, in sheet order. */
export const PERSONA_SHEET_FIELDS: readonly { label: string; key: keyof Persona }[] = [
  { label: 'NAME', key: 'name' },
  { label: 'TAGLINE', key: 'tagline' },
  { label: 'VOICE', key: 'voice' },
  { label: 'SPEECH_STYLE', key: 'speechStyle' },
  { label: 'TEMPERAMENT', key: 'temperament' },
  { label: 'HUMOUR', key: 'humour' },
  { label: 'FEARS', key: 'fears' },
  { label: 'CHESS_STYLE', key: 'chessStyle' },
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
];
