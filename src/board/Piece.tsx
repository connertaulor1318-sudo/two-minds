import Svg, { Circle, Path } from 'react-native-svg';
import type { PieceColor, PieceType } from '../logic/chessView';
import { PIECES, type PieceKey } from './pieces';

interface Props {
  type: PieceType;
  color: PieceColor;
  size: number;
}

/** One chess piece, drawn from the open-licensed cburnett vector set. */
export function Piece({ type, color, size }: Props) {
  const key = `${color}${type.toUpperCase()}` as PieceKey;
  const shapes = PIECES[key] ?? [];
  return (
    <Svg width={size} height={size} viewBox="0 0 45 45">
      {shapes.map((shape, index) =>
        shape.tag === 'circle' ? (
          <Circle
            key={index}
            cx={shape.cx ?? 0}
            cy={shape.cy ?? 0}
            r={shape.r ?? 0}
            fill={shape.fill ?? '#000'}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
          />
        ) : (
          <Path
            key={index}
            d={shape.d ?? ''}
            fill={shape.fill ?? '#000'}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
            strokeLinecap={shape.strokeLinecap}
            strokeLinejoin={shape.strokeLinejoin}
            fillRule={shape.fillRule}
          />
        ),
      )}
    </Svg>
  );
}
