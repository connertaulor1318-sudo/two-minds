import { focusableSelector, nextFocusIndex, shouldCloseOnBackdrop, shouldCloseOnEscape } from './dialogA11y';

describe('dialog helpers', () => {
  it('closes on Escape only', () => {
    expect(shouldCloseOnEscape('Escape')).toBe(true);
    expect(shouldCloseOnEscape('Esc')).toBe(true);
    expect(shouldCloseOnEscape('Enter')).toBe(false);
  });

  it('only closes on a backdrop press when there is a close handler', () => {
    expect(shouldCloseOnBackdrop(true)).toBe(true);
    expect(shouldCloseOnBackdrop(false)).toBe(false);
  });

  it('keeps Tab focus inside the dialog and wraps at both ends', () => {
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
    expect(nextFocusIndex(0, 3, false)).toBe(1);
    expect(nextFocusIndex(2, 3, false)).toBe(0);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(1, 3, true)).toBe(0);
    expect(nextFocusIndex(0, 0, false)).toBe(-1);
  });

  it('selects buttons, inputs, links and tab stops', () => {
    const selector = focusableSelector();
    expect(selector).toContain('button:not([disabled])');
    expect(selector).toContain('input:not([disabled])');
    expect(selector).toContain('a[href]');
    expect(selector).not.toContain('[tabindex="-1"]:');
  });
});
