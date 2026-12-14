import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { boardFromFen, squareName } from '../logic/chessView';
import { useColors } from '../state/theme';
import { PieceGlyph } from './PieceGlyph';

interface Props {
  fen: string;
  size: number;
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
  orientation: 'w' | 'b';
}

function coordsFor(square: string, orientation: 'w' | 'b'): { file: number; row: number } | null {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  if (Number.isNaN(rank) || file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  const row = 8 - rank;
  return orientation === 'w' ? { file, row } : { file: 7 - file, row: 7 - row };
}

export function Board({ fen, size, lastMove, checkSquare, orientation }: Props) {
  const colors = useColors();
  const board = boardFromFen(fen);
  const square = size / 8;
  const lastFrom = lastMove ? coordsFor(lastMove.from, orientation) : null;
  const lastTo = lastMove ? coordsFor(lastMove.to, orientation) : null;
  const check = checkSquare ? coordsFor(checkSquare, orientation) : null;

  return (
    <View style={{ width: size, height: size, borderRadius: 10, overflow: 'hidden' }}>
      <Svg width={size} height={size}>
        {board.map((row, rowIndex) =>
          row.map((_, fileIndex) => {
            const dark = (rowIndex + fileIndex) % 2 === 1;
            return (
              <Rect
                key={`sq-${fileIndex}-${rowIndex}`}
                x={fileIndex * square}
                y={rowIndex * square}
                width={square}
                height={square}
                fill={dark ? colors.boardDark : colors.boardLight}
              />
            );
          }),
        )}

        {lastFrom ? (
          <Rect
            x={lastFrom.file * square}
            y={lastFrom.row * square}
            width={square}
            height={square}
            fill={colors.lastMove}
            opacity={0.28}
          />
        ) : null}
        {lastTo ? (
          <Rect
            x={lastTo.file * square + 2}
            y={lastTo.row * square + 2}
            width={square - 4}
            height={square - 4}
            fill="none"
            stroke={colors.lastMove}
            strokeWidth={3}
          />
        ) : null}
        {check ? (
          <Rect
            x={check.file * square}
            y={check.row * square}
            width={square}
            height={square}
            fill={colors.check}
            opacity={0.45}
          />
        ) : null}
      </Svg>

      {board.map((row, rowIndex) =>
        row.map((piece, fileIndex) => {
          if (!piece) return null;
          const name = squareName(fileIndex, rowIndex);
          const coords = coordsFor(name, orientation);
          if (!coords) return null;
          return (
            <View
              key={`p-${name}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: coords.file * square,
                top: coords.row * square,
                width: square,
                height: square,
              }}
            >
              <PieceGlyph type={piece.type} color={piece.color} size={square} />
            </View>
          );
        }),
      )}
    </View>
  );
}
