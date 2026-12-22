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
  /** Custom overlay scrollbar. Translucent so it sits softly on any surface. */
  scrollbarTrack: string;
  scrollbarThumb: string;
  scrollbarThumbHover: string;
  scrollbarThumbActive: string;
}

const dark: Palette = {
  bg: '#121A1C',
  surface: '#1C2829',
  surfaceRaised: '#293637',
  line: '#3B4A48',
  lineStrong: '#62716A',
  text: '#F4F0E7',
  textMuted: '#B8C0B5',
  textFaint: '#88978D',
  accent: '#E7B85C',
  accentSoft: '#413923',
  onAccent: '#FFF8ED',
  whiteSide: '#F1E7D5',
  blackSide: '#B99A77',
  success: '#8DB89A',
  danger: '#F06A5E',
  warning: '#E2B86B',
  overlay: 'rgba(9, 7, 5, 0.78)',
  shadow: '#090705',
  boardLight: '#E7D7B7',
  boardDark: '#536D65',
  boardLastMove: 'rgba(227, 75, 63, 0.38)',
  boardSelected: 'rgba(238, 169, 83, 0.56)',
  boardDot: 'rgba(24, 17, 12, 0.30)',
  boardRing: 'rgba(227, 75, 63, 0.76)',
  boardCheckGlow: '#E34B3F',
  boardEdge: '#4E3729',
  archivePaper: '#211D19',
  archivePaperRaised: '#2B251F',
  archiveInk: '#F4EBDD',
  archiveInkMuted: '#C1B39F',
  archiveShelf: '#392E24',
  archiveEdge: '#564534',
  ember: '#E34B3F',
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
  scrollbarTrack: 'rgba(244, 240, 231, 0.06)',
  scrollbarThumb: 'rgba(244, 240, 231, 0.22)',
  scrollbarThumbHover: 'rgba(244, 240, 231, 0.38)',
  scrollbarThumbActive: 'rgba(231, 184, 92, 0.78)',
};

const light: Palette = {
  bg: '#EEE8D9',
  surface: '#FBF8EF',
  surfaceRaised: '#E4DDCA',
  line: '#C8BEA9',
  lineStrong: '#938A74',
  text: '#172426',
  textMuted: '#4E5B55',
  textFaint: '#68746B',
  accent: '#B64C36',
  accentSoft: '#EAD5C8',
  onAccent: '#FFF9F1',
  whiteSide: '#F1E7D5',
  blackSide: '#594434',
  success: '#397451',
  danger: '#B72E29',
  warning: '#8F5C21',
  overlay: 'rgba(30, 22, 16, 0.58)',
  shadow: '#39291C',
  boardLight: '#F2E5C9',
  boardDark: '#638078',
  boardLastMove: 'rgba(200, 50, 43, 0.34)',
  boardSelected: 'rgba(236, 168, 83, 0.58)',
  boardDot: 'rgba(40, 29, 20, 0.28)',
  boardRing: 'rgba(190, 46, 40, 0.78)',
  boardCheckGlow: '#C8322B',
  boardEdge: '#6F5039',
  archivePaper: '#F2EBDD',
  archivePaperRaised: '#EAE0CF',
  archiveInk: '#282019',
  archiveInkMuted: '#625344',
  archiveShelf: '#D7C5A9',
  archiveEdge: '#B9A58B',
  ember: '#C8322B',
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
  scrollbarTrack: 'rgba(23, 36, 38, 0.06)',
  scrollbarThumb: 'rgba(23, 36, 38, 0.24)',
  scrollbarThumbHover: 'rgba(23, 36, 38, 0.40)',
  scrollbarThumbActive: 'rgba(182, 76, 54, 0.70)',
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
  display: { fontSize: 38, lineHeight: 44, fontWeight: '900' as const, letterSpacing: -1.35 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const, letterSpacing: -0.7 },
  headline: { fontSize: 19, lineHeight: 25, fontWeight: '700' as const, letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  caption: { fontSize: 11, lineHeight: 15, fontWeight: '500' as const },
  overline: { fontSize: 11, lineHeight: 15, fontWeight: '700' as const, letterSpacing: 1.2 },
} as const;

export const MOOD_COLORS: Record<Mood, string> = {
  calm: '#7EAA89',
  confident: '#C77A3A',
  cocky: '#A47C9C',
  tilted: '#E34B3F',
  desperate: '#D3A24F',
  resigned: '#9A8C7C',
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
