import { DESKTOP_BREAKPOINT, desktopBoardSize, isWideLayout } from './layout';

describe('desktop layout helpers', () => {
  it('always uses the wide layout inside the desktop app', () => {
    expect(isWideLayout(600, true, 'ios')).toBe(true);
    expect(isWideLayout(1400, true, 'web')).toBe(true);
  });

  it('uses the wide layout in a wide web window only', () => {
    expect(isWideLayout(DESKTOP_BREAKPOINT, false, 'web')).toBe(true);
    expect(isWideLayout(DESKTOP_BREAKPOINT - 1, false, 'web')).toBe(false);
    expect(isWideLayout(1400, false, 'android')).toBe(false);
    expect(isWideLayout(1400, false, 'ios')).toBe(false);
  });

  it('makes the desktop board a whole square of 8px and leaves room for the eval bar', () => {
    const size = desktopBoardSize({ width: 600, height: 700, showEval: true, evalSpace: 22 });
    expect(size % 8).toBe(0);
    expect(size).toBe(576);
    const noEval = desktopBoardSize({ width: 600, height: 700, showEval: false, evalSpace: 22 });
    expect(noEval).toBe(600);
  });

  it('clamps the desktop board to the minimum and maximum', () => {
    expect(desktopBoardSize({ width: 100, height: 100, showEval: false, evalSpace: 22 })).toBe(280);
    expect(desktopBoardSize({ width: 2000, height: 2000, showEval: false, evalSpace: 22 })).toBe(640);
  });
});
