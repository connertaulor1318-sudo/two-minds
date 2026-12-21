/** Motion timing shared by the desktop shell and its components. Pure helpers only. */
export const MOTION = {
  fast: 120,
  normal: 200,
  slow: 320,
  toast: 3200,
} as const;

/** Return 0 when motion is reduced, so callers can pass the result to a timer. */
export function motionDuration(reduced: boolean, duration: number): number {
  return reduced ? 0 : Math.max(0, duration);
}

/** Slide distance for a panel or toast. Zero when motion is reduced. */
export function motionOffset(reduced: boolean, distance: number): number {
  return reduced ? 0 : distance;
}

/** Top offset of the sidebar active indicator for one item. */
export function sidebarIndicatorTop(index: number, itemHeight: number, gap: number): number {
  return Math.max(0, index) * (itemHeight + gap);
}

/** Which top-level tab a desktop route belongs to. Unknown routes fall back to Table. */
export type DesktopSection = 'table' | 'minds' | 'tournaments' | 'log' | 'settings';

export function desktopSectionForPath(pathname: string): DesktopSection {
  const path = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/game' || path === '/persona-game' || path === '/versus') return 'table';
  if (
    path === '/minds' ||
    path === '/editor' ||
    path === '/mind' ||
    path === '/chest' ||
    path === '/profile-edit'
  ) {
    return 'minds';
  }
  if (path === '/tournaments' || path === '/tournament') return 'tournaments';
  if (path === '/log') return 'log';
  if (path === '/settings') return 'settings';
  return 'table';
}
