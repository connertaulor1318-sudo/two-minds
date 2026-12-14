import type { Mood } from './types/bot';

export type ThemeMode = 'dark' | 'light';

/** Every colour the app uses. Both themes carry the same keys. */
export interface Palette {
  bg: string;
  bgSoft: string;
  panel: string;
  panelAlt: string;
  line: string;
  gold: string;
  goldSoft: string;
  text: string;
  textMuted: string;
  textDim: string;
  /** Colour of the White bot's name. */
  white: string;
  black: string;
  boardLight: string;
  boardDark: string;
  boardEdge: string;
  lastMove: string;
  check: string;
  danger: string;
  good: string;
}

const dark: Palette = {
  bg: '#0E1013',
  bgSoft: '#141821',
  panel: '#191E27',
  panelAlt: '#20262F',
  line: '#2C333F',
  gold: '#E8B84B',
  goldSoft: '#F4D89A',
  text: '#F2EFE6',
  textMuted: '#9AA0AA',
  textDim: '#6C727C',
  white: '#F6F2E7',
  black: '#1B1F26',
  boardLight: '#D9CBB0',
  boardDark: '#6B5B44',
  boardEdge: '#3A3226',
  lastMove: '#E8B84B',
  check: '#E06C5B',
  danger: '#E06C5B',
  good: '#6FB1A6',
};

const light: Palette = {
  bg: '#F7F2E7',
  bgSoft: '#EFE7D6',
  panel: '#FFFDF7',
  panelAlt: '#F4ECDA',
  line: '#D9CBB2',
  gold: '#9A6A15',
  goldSoft: '#7A5310',
  text: '#221C12',
  textMuted: '#574E3F',
  textDim: '#857A67',
  white: '#221C12',
  black: '#1B1F26',
  boardLight: '#F1E4C8',
  boardDark: '#A98D63',
  boardEdge: '#8A7656',
  lastMove: '#9A6A15',
  check: '#B8452F',
  danger: '#B8452F',
  good: '#22796A',
};

export const PALETTES: Record<ThemeMode, Palette> = { dark, light };

/** The dark palette, kept for code that runs before a theme is picked. */
export const COLORS: Palette = dark;

export const MOOD_COLORS: Record<Mood, string> = {
  calm: '#6FB1A6',
  confident: '#6FA8DC',
  cocky: '#C792EA',
  tilted: '#E06C5B',
  desperate: '#E0A05B',
  resigned: '#7A8290',
};

export const MOOD_LABELS: Record<Mood, string> = {
  calm: 'calm',
  confident: 'confident',
  cocky: 'cocky',
  tilted: 'tilted',
  desperate: 'desperate',
  resigned: 'resigned',
};

export const MOOD_ICONS: Record<Mood, string> = {
  calm: '·',
  confident: '◔',
  cocky: '◉',
  tilted: '✕',
  desperate: '!',
  resigned: '…',
};

export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const RADIUS = { sm: 8, md: 12, lg: 18, pill: 999 } as const;
