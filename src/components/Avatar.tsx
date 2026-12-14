import { Image, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { AvatarChoice } from '../types/bot';
import { useColors } from '../state/theme';

export interface BuiltinAvatarInfo {
  id: string;
  label: string;
}

/** The built-in cast of faces. All drawn with SVG, all readable at 28 pixels. */
export const BUILTIN_AVATARS: readonly BuiltinAvatarInfo[] = [
  { id: 'mask', label: 'Mask' },
  { id: 'owl', label: 'Owl' },
  { id: 'fox', label: 'Fox' },
  { id: 'knight', label: 'Knight' },
  { id: 'robot', label: 'Robot' },
  { id: 'flame', label: 'Flame' },
];

const BACKGROUND: Record<string, string> = {
  mask: '#3B2450',
  owl: '#1D3145',
  fox: '#432619',
  knight: '#262B45',
  robot: '#183129',
  flame: '#3D1A1F',
};

function Face({ id, size }: { id: string; size: number }) {
  const colors = useColors();
  const bg = BACKGROUND[id] ?? colors.panelAlt;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={50} fill={bg} />

      {id === 'mask' ? (
        <G>
          <Path d="M28 30 L18 14 L36 22 Z" fill="#E8B84B" />
          <Path d="M72 30 L82 14 L64 22 Z" fill="#E8B84B" />
          <Path
            d="M30 32 Q50 18 70 32 Q72 64 50 82 Q28 64 30 32 Z"
            fill="#F6E3B0"
            stroke="#B98F3E"
            strokeWidth={3}
          />
          <Path d="M35 45 Q42 37 49 45 Q42 51 35 45 Z" fill="#2A1B36" />
          <Path d="M51 45 Q58 37 65 45 Q58 51 51 45 Z" fill="#2A1B36" />
          <Path d="M41 64 Q50 71 59 64" stroke="#B98F3E" strokeWidth={3} fill="none" />
        </G>
      ) : null}

      {id === 'owl' ? (
        <G>
          <Path d="M24 30 L38 42 L26 52 Z" fill="#E8B84B" />
          <Path d="M76 30 L62 42 L74 52 Z" fill="#E8B84B" />
          <Circle cx={50} cy={54} r={34} fill="#F2E7CF" />
          <Circle cx={38} cy={46} r={13} fill="#FFFFFF" />
          <Circle cx={62} cy={46} r={13} fill="#FFFFFF" />
          <Circle cx={38} cy={46} r={6} fill="#1B1F26" />
          <Circle cx={62} cy={46} r={6} fill="#1B1F26" />
          <Path d="M50 56 L44 66 L56 66 Z" fill="#E8B84B" />
          <Path d="M34 78 Q50 86 66 78" stroke="#D9C39A" strokeWidth={3} fill="none" />
        </G>
      ) : null}

      {id === 'fox' ? (
        <G>
          <Path d="M26 26 L40 44 L26 54 Z" fill="#E8B84B" />
          <Path d="M74 26 L60 44 L74 54 Z" fill="#E8B84B" />
          <Path d="M28 44 Q50 26 72 44 Q72 72 50 86 Q28 72 28 44 Z" fill="#F0A24A" />
          <Path d="M37 56 Q50 47 63 56 Q50 76 37 56 Z" fill="#F6E3C4" />
          <Circle cx={41} cy={52} r={4.5} fill="#1B1F26" />
          <Circle cx={59} cy={52} r={4.5} fill="#1B1F26" />
          <Path d="M50 60 L45 68 L55 68 Z" fill="#1B1F26" />
        </G>
      ) : null}

      {id === 'knight' ? (
        <G>
          <Path
            d="M33 84 L33 60 Q32 42 46 33 L50 20 L56 35 L66 31 Q79 44 77 60 L75 84 Z"
            fill="#EFE3C6"
          />
          <Path d="M46 33 Q40 46 40 58 L34 60 Q34 44 46 33 Z" fill="#D8B77A" />
          <Circle cx={57} cy={48} r={4} fill="#1B1F26" />
          <Path d="M68 62 L69 74" stroke="#C9A46A" strokeWidth={3} />
          <Rect x={27} y={82} width={48} height={9} rx={3} fill="#EFE3C6" />
        </G>
      ) : null}

      {id === 'robot' ? (
        <G>
          <Rect x={48} y={18} width={4} height={12} fill="#E8B84B" />
          <Circle cx={50} cy={16} r={5} fill="#E8B84B" />
          <Rect x={26} y={30} width={48} height={46} rx={13} fill="#EDE6D6" />
          <Rect x={22} y={46} width={6} height={16} rx={3} fill="#C9C0AC" />
          <Rect x={72} y={46} width={6} height={16} rx={3} fill="#C9C0AC" />
          <Circle cx={40} cy={50} r={6} fill="#1B1F26" />
          <Circle cx={60} cy={50} r={6} fill="#1B1F26" />
          <Rect x={41} y={62} width={18} height={5} rx={2.5} fill="#E8B84B" />
        </G>
      ) : null}

      {id === 'flame' ? (
        <G>
          <Path
            d="M50 12 Q66 36 62 50 Q72 46 74 58 Q76 80 50 90 Q24 80 26 58 Q28 46 38 50 Q34 36 50 12 Z"
            fill="#F2913D"
          />
          <Path
            d="M50 40 Q60 54 56 64 Q54 78 50 80 Q46 78 44 64 Q40 54 50 40 Z"
            fill="#F8D07A"
          />
        </G>
      ) : null}

      {!BACKGROUND[id] ? (
        <G>
          <Circle cx={50} cy={54} r={26} fill={colors.panelAlt} />
          <Circle cx={41} cy={50} r={4} fill={colors.textMuted} />
          <Circle cx={59} cy={50} r={4} fill={colors.textMuted} />
        </G>
      ) : null}
    </Svg>
  );
}

interface Props {
  avatar: AvatarChoice;
  size?: number;
  highlight?: boolean;
}

export function Avatar({ avatar, size = 44, highlight = false }: Props) {
  const colors = useColors();
  const border = highlight ? colors.gold : colors.line;
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: border,
    overflow: 'hidden' as const,
    backgroundColor: colors.panelAlt,
  };

  if (avatar.kind === 'photo' && avatar.uri) {
    return (
      <View style={frame}>
        <Image source={{ uri: avatar.uri }} style={{ width: '100%', height: '100%' }} />
      </View>
    );
  }

  return (
    <View style={frame}>
      <Face id={avatar.id} size={size - 4} />
    </View>
  );
}
