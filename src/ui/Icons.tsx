import Svg, { Path } from 'react-native-svg';

export type IconName =
  | 'table'
  | 'minds'
  | 'log'
  | 'settings'
  | 'back'
  | 'chevron'
  | 'more'
  | 'play'
  | 'pause'
  | 'step'
  | 'close'
  | 'swap'
  | 'trash'
  | 'edit'
  | 'copy'
  | 'share'
  | 'plus'
  | 'chest'
  | 'check'
  | 'key'
  | 'flag'
  | 'clock'
  | 'system'
  | 'trophy'
  | 'flip'
  | 'chat'
  | 'profile'
  | 'sun'
  | 'moon'
  | 'warning'
  | 'spark'
  | 'refresh'
  | 'search';

/** A small, consistent stroke icon set. No icon font, no extra package. */
const PATHS: Record<IconName, string> = {
  table: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  minds:
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 7-5s7 2 7 5M15 20c0-2 2-4 5-4 1.5 0 2.5.5 3 1.5',
  log: 'M4 6h16M4 12h16M4 18h10',
  settings: 'M4 7h10M18 7h2M16 5v4M4 17h2M10 17h10M8 15v4',
  back: 'M15 18l-6-6 6-6',
  chevron: 'M9 18l6-6-6-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  step: 'M6 5l9 7-9 7zM19 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  swap: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  share: 'M12 3v12M8 7l4-4 4 4M5 14v6h14v-6',
  plus: 'M12 5v14M5 12h14',
  chest: 'M3 10h18v10H3zM3 10l2-5h14l2 5M12 10v10M10 14h4',
  check: 'M5 13l4 4L19 7',
  key: 'M21 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12.5 10.5L3 20v2h3v-2h2v-2h2l2.5-2.5',
  flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  system: 'M4 5h16v11H4zM9 20h6M12 16v4',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3M12 13v5M8 21h8M9 18h6',
  flip: 'M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3',
  chat: 'M4 5h16v11H9l-5 4z',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c0-3 3-5 7-5s7 2 7 5',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  warning: 'M12 3l9 16H3zM12 9v5M12 17h.01',
  spark: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  refresh: 'M20 11a8 8 0 0 0-14.5-4M4 13a8 8 0 0 0 14.5 4M4 4v4h4M20 20v-4h-4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
};

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 22, color = '#9BA7B8', strokeWidth = 1.8 }: Props) {
  const dot = name === 'more';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={dot ? 2.8 : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
