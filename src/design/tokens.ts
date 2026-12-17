import type { MonogramColor, Mood } from '../types/bot';

/**
 * Duality design tokens. Every screen reads colours, space and type from here.
 * No screen should write a raw colour or a raw spacing number.
 */

export type ThemePreference = 'dark' | 'light' | 'system';
export type ThemeMode = 'dark' | 'light';
export type ResolvedTheme = ThemeMode;

export interface Palette {
  bg: string;
  surface: string;
  surfaceRaised: string;
  line: string;
  lineStrong: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  whiteSide: string;
  blackSide: string;
  success: string;
  danger: string;
  warning: string;
  overlay: string;
  shadow: string;
  boardLight: string;
  boardDark: string;
  boardLastMove: string;
  boardSelected: string;
  boardDot: string;
  boardRing: string;
  boardCheckGlow: string;
  boardEdge: string;
  archivePaper: string;
  archivePaperRaised: string;
  archiveInk: string;
  archiveInkMuted: string;
  archiveShelf: string;
  archiveEdge: string;
  ember: string;
  ash: string;
  burnChar: string;
  burnCharDeep: string;
  burnCharLip: string;
  burnCharLipHi: string;
  burnGlowCore: string;
  burnGlowMid: string;
  burnGlowDeep: string;
  burnEmberHot: string;
  burnEmber: string;
  burnAsh: string;
  burnAshDark: string;
  burnAshLight: string;
  burnSmoke: string;
  burnShadow: string;
}

const dark: Palette = {
  bg: '#0F141B',
  surface: '#171E28',
  surfaceRaised: '#1F2835',
  line: '#2B3646',
  lineStrong: '#3A475A',
  text: '#F3F1EC',
  textMuted: '#9BA7B8',
  textFaint: '#7C889D',
  accent: '#5B9DFF',
  accentSoft: '#1B2C44',
  onAccent: '#06121F',
  whiteSide: '#F1EDE4',
  blackSide: '#8AA4C8',
  success: '#5ED1A4',
  danger: '#FF6E6E',
  warning: '#FFC46B',
  overlay: 'rgba(4, 8, 14, 0.72)',
  shadow: '#05080D',
  boardLight: '#F0D9B5',
  boardDark: '#B58863',
  boardLastMove: 'rgba(246, 228, 124, 0.55)',
  boardSelected: 'rgba(245, 243, 108, 0.58)',
  boardDot: 'rgba(18, 22, 28, 0.20)',
  boardRing: 'rgba(18, 22, 28, 0.26)',
  boardCheckGlow: '#FF3B30',
  boardEdge: '#8B6A4B',
  archivePaper: '#241F18',
  archivePaperRaised: '#2C261D',
  archiveInk: '#E8DCC3',
  archiveInkMuted: '#B3A586',
  archiveShelf: '#3A3125',
  archiveEdge: '#4A3D2C',
  ember: '#FF8A3D',
  ash: '#3A342E',
  burnChar: '#080606',
  burnCharDeep: '#22130C',
  burnCharLip: '#503424',
  burnCharLipHi: '#D08A52',
  burnGlowCore: '#FFE7B8',
  burnGlowMid: '#FF9A3C',
  burnGlowDeep: '#D9480F',
  burnEmberHot: '#FFE3A6',
  burnEmber: '#FF8A2A',
  burnAsh: '#6B655F',
  burnAshDark: '#47423E',
  burnAshLight: '#8C857D',
  burnSmoke: '#8E8780',
  burnShadow: '#000000',
};

const light: Palette = {
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  surfaceRaised: '#F0EDE6',
  line: '#DDD8CE',
  lineStrong: '#C6C0B4',
  text: '#121821',
  textMuted: '#5A6472',
  textFaint: '#626D7C',
  accent: '#2563EB',
  accentSoft: '#E3ECFD',
  onAccent: '#FFFFFF',
  whiteSide: '#3B3A36',
  blackSide: '#1C2532',
  success: '#17815F',
  danger: '#C63737',
  warning: '#9A6500',
  overlay: 'rgba(12, 16, 22, 0.55)',
  shadow: '#1D2330',
  boardLight: '#F0D9B5',
  boardDark: '#B58863',
  boardLastMove: 'rgba(246, 228, 124, 0.62)',
  boardSelected: 'rgba(245, 243, 108, 0.64)',
  boardDot: 'rgba(18, 22, 28, 0.22)',
  boardRing: 'rgba(18, 22, 28, 0.28)',
  boardCheckGlow: '#FF3B30',
  boardEdge: '#8B6A4B',
  archivePaper: '#F2E9D6',
  archivePaperRaised: '#EADFC8',
  archiveInk: '#33291B',
  archiveInkMuted: '#6B5B43',
  archiveShelf: '#D9C9A8',
  archiveEdge: '#C3AE87',
  ember: '#C2571A',
  ash: '#3B342C',
  burnChar: '#080606',
  burnCharDeep: '#22130C',
  burnCharLip: '#503424',
  burnCharLipHi: '#D08A52',
  burnGlowCore: '#FFE7B8',
  burnGlowMid: '#FF9A3C',
  burnGlowDeep: '#D9480F',
  burnEmberHot: '#FFE3A6',
  burnEmber: '#FF8A2A',
  burnAsh: '#5E5751',
  burnAshDark: '#3B3632',
  burnAshLight: '#7A736C',
  burnSmoke: '#5A544F',
  burnShadow: '#000000',
};

export const PALETTES: Record<ThemeMode, Palette> = { dark, light };

/** Spacing scale. Base unit is 4. */
export const S = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  huge: 32,
  giant: 40,
} as const;

/** Corner radii. */
export const R = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target, in pixels. */
export const HIT = 44;

/** Type scale. */
export const TYPE = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800' as const, letterSpacing: -0.6 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.3 },
  headline: { fontSize: 19, lineHeight: 25, fontWeight: '700' as const, letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  caption: { fontSize: 11, lineHeight: 15, fontWeight: '500' as const },
  overline: { fontSize: 11, lineHeight: 15, fontWeight: '700' as const, letterSpacing: 1.2 },
} as const;

export const MOOD_COLORS: Record<Mood, string> = {
  calm: '#5ED1A4',
  confident: '#5B9DFF',
  cocky: '#B58CFF',
  tilted: '#FF7A6B',
  desperate: '#FFC46B',
  resigned: '#8B94A3',
};

export const MOOD_LABELS: Record<Mood, string> = {
  calm: 'Calm',
  confident: 'Confident',
  cocky: 'Cocky',
  tilted: 'Tilted',
  desperate: 'Desperate',
  resigned: 'Resigned',
};

/** Monogram background colours for avatars. Readable with white initials. */
export const MONOGRAM_FILL: Record<MonogramColor, string> = {
  blue: '#2F63C8',
  mint: '#1B7F66',
  amber: '#A86B12',
  violet: '#5B43C4',
  rose: '#B23B5E',
  slate: '#44506A',
};

/** The two sides, as translucent tints for chips and badges. */
export const SIDE_TINT = {
  w: 'rgba(241, 237, 228, 0.14)',
  b: 'rgba(138, 164, 200, 0.18)',
} as const;
