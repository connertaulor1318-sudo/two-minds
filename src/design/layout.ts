import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';
import { isDesktopApp } from '../state/desktop';
import { S } from './tokens';

/**
 * Layout helpers for the PC layout. The desktop shell always uses the wide
 * layout. A normal browser window also gets it once it is wide enough.
 */
export const DESKTOP_BREAKPOINT = 1000;

/** Width of the desktop sidebar. The same value is used by the shell and by screens. */
export const SIDEBAR_WIDTH = 236;

/** Maximum width of a centred page on a wide screen. */
export const DESKTOP_PAGE_MAX = 1240;

/** Maximum width of a single-column form on a wide screen. */
export const DESKTOP_FORM_MAX = 900;

/**
 * Type for character speech on desktop. Mobile keeps the compact sizes.
 * 17 px body text reads well in the narrow conversation column and in the
 * two-column log. A 25 px line height (about 1.47) keeps lines easy to scan.
 * Sender names stay 12 px, so they read as labels above the message.
 */
export const DESKTOP_MESSAGE_TYPE = {
  fontSize: 17,
  lineHeight: 25,
  nameFontSize: 12,
  nameLineHeight: 16,
} as const;

export const desktopMessageText = {
  fontSize: DESKTOP_MESSAGE_TYPE.fontSize,
  lineHeight: DESKTOP_MESSAGE_TYPE.lineHeight,
} as const;

export const desktopMessageName = {
  fontSize: DESKTOP_MESSAGE_TYPE.nameFontSize,
  lineHeight: DESKTOP_MESSAGE_TYPE.nameLineHeight,
} as const;

/** Padding at the sides of a desktop page. */
export const DESKTOP_PAGE_PADDING = 28;

export const desktopPageStyle: ViewStyle = {
  width: '100%',
  maxWidth: DESKTOP_PAGE_MAX,
  alignSelf: 'center',
};

export const desktopFormStyle: ViewStyle = {
  width: '100%',
  maxWidth: DESKTOP_FORM_MAX,
  alignSelf: 'center',
};

export function isWideLayout(
  width: number,
  desktopShell: boolean,
  platform: string = Platform.OS,
): boolean {
  if (desktopShell) return true;
  return platform === 'web' && width >= DESKTOP_BREAKPOINT;
}

export function useDesktopLayout(): boolean {
  const { width } = useWindowDimensions();
  return isWideLayout(width, isDesktopApp());
}

/** Width of the area beside the sidebar. Other screens size boards from this. */
export function desktopContentWidth(windowWidth: number, wide: boolean): number {
  return wide ? Math.max(320, windowWidth - SIDEBAR_WIDTH) : windowWidth;
}

/** Board size on a wide screen. Always a whole square of 8px (one square per cell). */
export function desktopBoardSize({
  width,
  height,
  showEval,
  evalSpace,
  max = 640,
  min = 280,
}: {
  width: number;
  height: number;
  showEval: boolean;
  evalSpace: number;
  max?: number;
  min?: number;
}): number {
  const usable = Math.max(240, width - (showEval ? evalSpace : 0));
  const raw = Math.min(usable, Math.max(240, height), max);
  return Math.max(min, Math.floor(raw / 8) * 8);
}

export interface DesktopGameMetrics {
  /** Width beside the sidebar. */
  contentWidth: number;
  /** Width of the right-hand chat and control column. */
  sideWidth: number;
  /** Width of the board, including room for the eval bar. */
  boardWidth: number;
  /** Board size, a multiple of 8. */
  boardSize: number;
  /** Space between the board column and the side column. */
  gap: number;
  /** Horizontal padding inside the screen. */
  padding: number;
}

/**
 * Work out the desktop game layout. The board and the side panel must both fit
 * inside the area beside the sidebar, down to a 900 px window. The board height
 * leaves room for the title bar and the two player panels, so nothing clips.
 */
export function desktopGameMetrics({
  width,
  height,
  wide,
  showEval,
  evalSpace,
  minSide = 290,
  maxSide = 400,
  maxBoard = 680,
  minBoard = 240,
}: {
  width: number;
  height: number;
  wide: boolean;
  showEval: boolean;
  evalSpace: number;
  minSide?: number;
  maxSide?: number;
  maxBoard?: number;
  minBoard?: number;
}): DesktopGameMetrics {
  const contentWidth = desktopContentWidth(width, wide);
  const padding = wide ? S.lg : S.md;
  const gap = wide ? S.lg : S.md;
  const inner = Math.max(240, contentWidth - padding * 2);
  const evalRoom = showEval ? evalSpace : 0;
  // Keep room for the board before the side panel takes its share.
  const boardFloor = minBoard + evalRoom;
  const sideShare = Math.round(inner * 0.34);
  const sideRoom = inner - gap - boardFloor;
  const sideWidth = Math.max(minSide, Math.min(maxSide, sideShare, Math.max(minSide, sideRoom)));
  const boardWidth = Math.max(boardFloor, inner - gap - sideWidth);
  const boardHeight = Math.max(240, height - (wide ? 280 : 0));
  const boardSize = desktopBoardSize({
    width: boardWidth,
    height: boardHeight,
    showEval,
    evalSpace,
    max: maxBoard,
    min: wide ? minBoard : 200,
  });
  return { contentWidth, sideWidth, boardWidth, boardSize, gap, padding };
}
