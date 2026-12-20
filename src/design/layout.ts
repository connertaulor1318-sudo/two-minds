import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';
import { isDesktopApp } from '../state/desktop';

/**
 * Layout helpers for the PC layout. The desktop shell always uses the wide
 * layout. A normal browser window also gets it once it is wide enough.
 */
export const DESKTOP_BREAKPOINT = 1000;

/** Maximum width of a centred page on a wide screen. */
export const DESKTOP_PAGE_MAX = 1160;

/** Maximum width of a single-column form on a wide screen. */
export const DESKTOP_FORM_MAX = 860;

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
