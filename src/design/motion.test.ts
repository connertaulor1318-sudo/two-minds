import {
  desktopSectionForPath,
  motionDuration,
  motionOffset,
  sidebarIndicatorTop,
} from './motion';

describe('motion helpers', () => {
  it('turns durations and offsets off when motion is reduced', () => {
    expect(motionDuration(false, 220)).toBe(220);
    expect(motionDuration(true, 220)).toBe(0);
    expect(motionOffset(false, 14)).toBe(14);
    expect(motionOffset(true, 14)).toBe(0);
  });

  it('places the sidebar indicator on the active item', () => {
    expect(sidebarIndicatorTop(0, 48, 6)).toBe(0);
    expect(sidebarIndicatorTop(2, 48, 6)).toBe(108);
    expect(sidebarIndicatorTop(-3, 48, 6)).toBe(0);
  });

  it('maps detail routes to their parent tab', () => {
    expect(desktopSectionForPath('/')).toBe('table');
    expect(desktopSectionForPath('/game')).toBe('table');
    expect(desktopSectionForPath('/persona-game?id=1')).toBe('table');
    expect(desktopSectionForPath('/versus')).toBe('table');
    expect(desktopSectionForPath('/minds')).toBe('minds');
    expect(desktopSectionForPath('/editor?id=new')).toBe('minds');
    expect(desktopSectionForPath('/mind?id=human-player')).toBe('minds');
    expect(desktopSectionForPath('/chest')).toBe('minds');
    expect(desktopSectionForPath('/profile-edit?id=x')).toBe('minds');
    expect(desktopSectionForPath('/tournaments')).toBe('tournaments');
    expect(desktopSectionForPath('/tournament?id=x')).toBe('tournaments');
    expect(desktopSectionForPath('/log')).toBe('log');
    expect(desktopSectionForPath('/settings')).toBe('settings');
    expect(desktopSectionForPath('/unknown')).toBe('table');
  });
});
