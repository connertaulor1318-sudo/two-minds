/** Small pure helpers for dialog focus and Escape handling. */

export function shouldCloseOnEscape(key: string): boolean {
  return key === 'Escape' || key === 'Esc';
}

export function shouldCloseOnBackdrop(hasCloseHandler: boolean): boolean {
  return hasCloseHandler;
}

export function focusableSelector(): string {
  return [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'textarea:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
}

/** Index of the next focus target when Tab is pressed inside a dialog. */
export function nextFocusIndex(current: number, count: number, shift: boolean): number {
  if (count <= 0) return -1;
  if (shift) return current <= 0 ? count - 1 : current - 1;
  return current >= count - 1 ? 0 : current + 1;
}
