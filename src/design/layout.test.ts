import {
  DESKTOP_BREAKPOINT,
  DESKTOP_MESSAGE_TYPE,
  SIDEBAR_WIDTH,
  desktopBoardSize,
  desktopContentWidth,
  desktopGameMetrics,
  desktopMessageName,
  desktopMessageText,
  isWideLayout,
} from './layout';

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

describe('desktop game metrics', () => {
  it('keeps the sidebar, board, eval bar and side panel inside a 900 px window', () => {
    const m = desktopGameMetrics({ width: 900, height: 640, wide: true, showEval: true, evalSpace: 22 });
    expect(m.contentWidth).toBe(900 - SIDEBAR_WIDTH);
    expect(m.sideWidth).toBeGreaterThanOrEqual(290);
    expect(m.boardSize % 8).toBe(0);
    expect(m.sideWidth + m.gap + m.boardSize + 22).toBeLessThanOrEqual(m.contentWidth - m.padding * 2 + 1);
  });

  it('does not let the board grow taller than the window allows', () => {
    const short = desktopGameMetrics({ width: 1360, height: 640, wide: true, showEval: true, evalSpace: 22 });
    const tall = desktopGameMetrics({ width: 1360, height: 900, wide: true, showEval: true, evalSpace: 22 });
    expect(short.boardSize).toBeLessThan(tall.boardSize);
    expect(tall.boardSize).toBeLessThanOrEqual(680);
  });

  it('uses more of the wide screen for the board and keeps the side panel capped', () => {
    const wide = desktopGameMetrics({ width: 1440, height: 900, wide: true, showEval: false, evalSpace: 22 });
    expect(wide.sideWidth).toBeLessThanOrEqual(400);
    expect(wide.boardSize).toBeGreaterThan(560);
    expect(desktopContentWidth(1440, true)).toBe(1440 - SIDEBAR_WIDTH);
    expect(desktopContentWidth(700, false)).toBe(700);
  });

  it('never drops the board below the minimum width', () => {
    const m = desktopGameMetrics({ width: 700, height: 600, wide: true, showEval: true, evalSpace: 22, minBoard: 240 });
    expect(m.boardSize).toBeGreaterThanOrEqual(240);
    expect(m.sideWidth).toBeGreaterThanOrEqual(290);
  });
});

describe('desktop conversation type', () => {
  it('uses a comfortable reading size and line height', () => {
    expect(desktopMessageText.fontSize).toBeGreaterThanOrEqual(17);
    expect(desktopMessageText.fontSize).toBeLessThanOrEqual(19);
    expect(desktopMessageText.lineHeight).toBeGreaterThanOrEqual(desktopMessageText.fontSize * 1.4);
    expect(desktopMessageText.lineHeight).toBeLessThanOrEqual(desktopMessageText.fontSize * 1.6);
  });

  it('keeps sender names clearly smaller than the message text', () => {
    expect(desktopMessageName.fontSize).toBeLessThan(desktopMessageText.fontSize);
    expect(desktopMessageName.lineHeight).toBeLessThan(desktopMessageText.lineHeight);
    expect(desktopMessageName.fontSize).toBeLessThanOrEqual(DESKTOP_MESSAGE_TYPE.nameFontSize);
    expect(DESKTOP_MESSAGE_TYPE.nameFontSize).toBeLessThanOrEqual(DESKTOP_MESSAGE_TYPE.fontSize - 3);
  });
});
