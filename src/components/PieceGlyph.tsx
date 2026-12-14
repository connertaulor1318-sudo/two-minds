import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { PieceColor, PieceType } from '../logic/chessView';

interface Props {
  type: PieceType;
  color: PieceColor;
  size: number;
}

/** Drawn chess pieces, so the board needs no font and no image files. */
export function PieceGlyph({ type, color, size }: Props) {
  const fill = color === 'w' ? '#F6F2E7' : '#181C23';
  const stroke = color === 'w' ? '#3A3429' : '#7C838F';

  const shapes = () => {
    switch (type) {
      case 'p':
        return (
          <>
            <Circle cx={50} cy={32} r={15} />
            <Path d="M34 78 Q34 56 50 53 Q66 56 66 78 Z" />
            <Rect x={26} y={78} width={48} height={10} rx={4} />
          </>
        );
      case 'r':
        return (
          <>
            <Rect x={26} y={78} width={48} height={11} rx={3} />
            <Path d="M33 78 L33 42 L27 42 L27 26 L40 26 L40 34 L46 34 L46 26 L54 26 L54 34 L60 34 L60 26 L73 26 L73 42 L67 42 L67 78 Z" />
          </>
        );
      case 'n':
        return (
          <>
            <Path d="M30 80 L30 60 Q32 42 48 37 L45 25 L58 29 L67 23 L65 41 Q80 52 78 80 Z" />
            <Rect x={25} y={78} width={53} height={11} rx={3} />
          </>
        );
      case 'b':
        return (
          <>
            <Circle cx={50} cy={24} r={7} />
            <Path d="M50 30 Q62 44 64 57 L68 78 L32 78 L36 57 Q38 44 50 30 Z" />
            <Rect x={27} y={78} width={46} height={11} rx={3} />
          </>
        );
      case 'q':
        return (
          <>
            <Circle cx={24} cy={42} r={6} />
            <Circle cx={38} cy={32} r={6} />
            <Circle cx={50} cy={26} r={6} />
            <Circle cx={62} cy={32} r={6} />
            <Circle cx={76} cy={42} r={6} />
            <Path d="M24 44 L32 78 L68 78 L76 44 L50 64 Z" />
            <Rect x={24} y={76} width={52} height={13} rx={4} />
          </>
        );
      case 'k':
        return (
          <>
            <Path d="M50 12 V34 M39 21 H61" strokeWidth={8} fill="none" />
            <Path d="M50 32 Q68 40 70 58 L73 76 L27 76 L30 58 Q32 40 50 32 Z" />
            <Rect x={21} y={74} width={58} height={14} rx={4} />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <G fill={fill} stroke={stroke} strokeWidth={4} strokeLinejoin="round">
        {shapes()}
      </G>
    </Svg>
  );
}
