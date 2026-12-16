import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { boardFromFen, type BoardPiece, type PieceColor, type PieceType } from '../logic/chessView';
import type { BoardMove } from '../logic/boardMoves';
import { useColors } from '../state/theme';
import { Piece } from './Piece';
import { EMPTY_TRACK, trackPosition, type TrackedPiece, type TrackState } from './tracker';

export type Orientation = 'w' | 'b';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface BoardProps {
  fen: string;
  size: number;
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
  /** All legal moves for the side to move. Used for dots, rings and hand moves. */
  moves: readonly BoardMove[];
  /** True in Step mode: taps and drags make a move through onMove. */
  interactive?: boolean;
  onMove?: (from: string, to: string, promotion?: PromotionPiece) => void;
  orientation?: Orientation;
}

interface Point {
  x: number;
  y: number;
}

function squareToXY(square: string, orientation: Orientation, sq: number): Point {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const col = orientation === 'b' ? 7 - file : file;
  const row = orientation === 'b' ? 7 - (8 - rank) : 8 - rank;
  return { x: col * sq, y: row * sq };
}

function xyToSquare(x: number, y: number, orientation: Orientation, sq: number): string | null {
  const col = Math.floor(x / sq);
  const row = Math.floor(y / sq);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  const file = orientation === 'b' ? 7 - col : col;
  const rank = orientation === 'b' ? 8 - (7 - row) : 8 - row;
  return `${String.fromCharCode(97 + file)}${rank}`;
}

function pieceOnSquare(fen: string, square: string): BoardPiece | null {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  const board = boardFromFen(fen);
  return board[8 - rank]?.[file] ?? null;
}

/** One piece that glides when its square changes. */
function AnimatedPiece({
  piece,
  size,
  orientation,
  hidden,
}: {
  piece: TrackedPiece;
  size: number;
  orientation: Orientation;
  hidden: boolean;
}) {
  const target = squareToXY(piece.square, orientation, size);
  const x = useSharedValue(target.x);
  const y = useSharedValue(target.y);
  const first = useRef(true);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (first.current || reduce) {
      first.current = false;
      x.value = target.x;
      y.value = target.y;
      return;
    }
    x.value = withTiming(target.x, { duration: 180, easing: Easing.out(Easing.cubic) });
    y.value = withTiming(target.y, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [target.x, target.y, x, y, reduce]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        { width: size, height: size, opacity: hidden ? 0 : 1 },
        style,
      ]}
    >
      <Piece type={piece.type} color={piece.color} size={size} />
    </Animated.View>
  );
}

/** A captured piece shrinks and fades out where it stood. */
function ExitingPiece({
  piece,
  size,
  orientation,
  squareSize,
}: {
  piece: TrackedPiece;
  size: number;
  orientation: Orientation;
  squareSize: number;
}) {
  const progress = useSharedValue(1);
  useEffect(() => {
    progress.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.quad) });
  }, [progress]);
  const target = squareToXY(piece.square, orientation, squareSize);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.55 + 0.45 * progress.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.exiting, { left: target.x, top: target.y, width: size, height: size }, style]}
    >
      <Piece type={piece.type} color={piece.color} size={size} />
    </Animated.View>
  );
}

export function Board({
  fen,
  size,
  lastMove,
  checkSquare,
  moves,
  interactive = false,
  onMove,
  orientation = 'w',
}: BoardProps) {
  const colors = useColors();
  const reduce = useReducedMotion();
  const sq = size / 8;
  const trackRef = useRef<TrackState>(EMPTY_TRACK);
  const keyRef = useRef('');
  const [view, setView] = useState<{ pieces: TrackedPiece[]; exiting: TrackedPiece[] }>(() => {
    const result = trackPosition(EMPTY_TRACK, fen, lastMove);
    trackRef.current = result.state;
    keyRef.current = `${fen}|${lastMove ? `${lastMove.from}${lastMove.to}` : ''}`;
    return { pieces: result.state.pieces, exiting: [] };
  });

  useEffect(() => {
    const key = `${fen}|${lastMove ? `${lastMove.from}${lastMove.to}` : ''}`;
    if (key === keyRef.current) return;
    keyRef.current = key;
    const result = trackPosition(trackRef.current, fen, lastMove);
    trackRef.current = result.state;
    setView((prev) => ({
      pieces: result.state.pieces,
      exiting:
        !reduce && result.exited.length > 0 ? [...prev.exiting, ...result.exited] : prev.exiting,
    }));
  }, [fen, lastMove, reduce]);

  useEffect(() => {
    if (view.exiting.length === 0) return;
    const timer = setTimeout(() => {
      setView((prev) => ({ ...prev, exiting: [] }));
    }, 220);
    return () => clearTimeout(timer);
  }, [view.exiting]);

  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [dragPiece, setDragPiece] = useState<TrackedPiece | null>(null);

  useEffect(() => {
    setSelected(null);
    setPromotion(null);
  }, [fen]);

  const sideToMove: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const targets = useMemo(() => {
    if (!selected) return [];
    const byTo = new Map<string, BoardMove>();
    for (const move of moves) {
      if (move.from === selected) byTo.set(move.to, move);
    }
    return [...byTo.values()];
  }, [moves, selected]);

  const liveRef = useRef({ selected, targets, interactive, onMove, sq, orientation, fen, sideToMove });
  liveRef.current = { selected, targets, interactive, onMove, sq, orientation, fen, sideToMove };

  const tapRef = useRef<(square: string) => void>(() => {});
  const attemptRef = useRef<(from: string, to: string, needsPromotion: boolean) => void>(() => {});

  tapRef.current = (square: string) => {
    const live = liveRef.current;
    const piece = pieceOnSquare(live.fen, square);
    if (live.selected) {
      const target = live.targets.find((move) => move.to === square);
      if (target) {
        attemptRef.current(live.selected, square, target.promotion);
        return;
      }
    }
    if (piece && piece.color === live.sideToMove) {
      setSelected((current) => (current === square ? null : square));
      return;
    }
    setSelected(null);
  };

  attemptRef.current = (from: string, to: string, needsPromotion: boolean) => {
    const live = liveRef.current;
    if (needsPromotion) {
      if (live.interactive && live.onMove) {
        setSelected(from);
        setPromotion({ from, to });
      } else {
        setSelected(null);
      }
      return;
    }
    if (live.interactive && live.onMove) live.onMove(from, to);
    setSelected(null);
  };

  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const draggingRef = useRef(false);
  const startRef = useRef<{ x: number; y: number; square: string | null }>({
    x: 0,
    y: 0,
    square: null,
  });

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const live = liveRef.current;
        const { locationX, locationY } = evt.nativeEvent;
        startRef.current = {
          x: locationX,
          y: locationY,
          square: xyToSquare(locationX, locationY, live.orientation, live.sq),
        };
        draggingRef.current = false;
        dragX.value = locationX;
        dragY.value = locationY;
      },
      onPanResponderMove: (_evt, gesture) => {
        const live = liveRef.current;
        if (!live.interactive || !live.onMove || !live.selected) return;
        if (!draggingRef.current) {
          if (Math.abs(gesture.dx) + Math.abs(gesture.dy) < 8) return;
          const piece = pieceOnSquare(live.fen, live.selected);
          if (!piece || piece.color !== live.sideToMove) return;
          const tracked = trackRef.current.pieces.find((item) => item.square === live.selected) ?? null;
          draggingRef.current = true;
          setDragPiece(tracked);
        }
        dragX.value = startRef.current.x + gesture.dx;
        dragY.value = startRef.current.y + gesture.dy;
      },
      onPanResponderRelease: (_evt, gesture) => {
        const live = liveRef.current;
        const wasDragging = draggingRef.current;
        draggingRef.current = false;
        setDragPiece(null);
        if (wasDragging) {
          const drop = xyToSquare(
            startRef.current.x + gesture.dx,
            startRef.current.y + gesture.dy,
            live.orientation,
            live.sq,
          );
          if (drop && live.selected) {
            const target = live.targets.find((move) => move.to === drop);
            if (target) attemptRef.current(live.selected, drop, target.promotion);
          }
          return;
        }
        if (startRef.current.square) tapRef.current(startRef.current.square);
      },
      onPanResponderTerminate: () => {
        draggingRef.current = false;
        setDragPiece(null);
      },
    }),
  ).current;

  const dragStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dragX.value - sq / 2 },
      { translateY: dragY.value - sq / 2 },
      { scale: 1.1 },
    ],
  }));

  const lastFrom = lastMove ? squareToXY(lastMove.from, orientation, sq) : null;
  const lastTo = lastMove ? squareToXY(lastMove.to, orientation, sq) : null;
  const selectedXY = selected ? squareToXY(selected, orientation, sq) : null;
  const checkXY = checkSquare ? squareToXY(checkSquare, orientation, sq) : null;
  const coordSize = Math.max(8, Math.round(sq * 0.23));

  return (
    <View style={{ width: size, height: size }}>
      <View
        {...pan.panHandlers}
        style={[styles.surface, { width: size, height: size, backgroundColor: colors.boardLight }]}
      >
        {/* Squares and the check glow */}
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          {boardFromFen(fen).map((row, rowIndex) =>
            row.map((_, fileIndex) => {
              const dark = (rowIndex + fileIndex) % 2 === 1;
              const displayFile = orientation === 'b' ? 7 - fileIndex : fileIndex;
              const displayRow = orientation === 'b' ? 7 - rowIndex : rowIndex;
              return (
                <Rect
                  key={`sq-${fileIndex}-${rowIndex}`}
                  x={displayFile * sq}
                  y={displayRow * sq}
                  width={sq}
                  height={sq}
                  fill={dark ? colors.boardDark : colors.boardLight}
                />
              );
            }),
          )}
          {checkXY ? (
            <>
              <Defs>
                <RadialGradient id="checkGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={colors.boardCheckGlow} stopOpacity={0.95} />
                  <Stop offset="55%" stopColor={colors.boardCheckGlow} stopOpacity={0.5} />
                  <Stop offset="100%" stopColor={colors.boardCheckGlow} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect
                x={checkXY.x}
                y={checkXY.y}
                width={sq}
                height={sq}
                fill="url(#checkGlow)"
              />
            </>
          ) : null}
        </Svg>

        {/* Last move tint */}
        {lastFrom ? (
          <View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                left: lastFrom.x,
                top: lastFrom.y,
                width: sq,
                height: sq,
                backgroundColor: colors.boardLastMove,
              },
            ]}
          />
        ) : null}
        {lastTo ? (
          <View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                left: lastTo.x,
                top: lastTo.y,
                width: sq,
                height: sq,
                backgroundColor: colors.boardLastMove,
              },
            ]}
          />
        ) : null}

        {/* Selected square */}
        {selectedXY ? (
          <Animated.View
            key={`sel-${selected}`}
            entering={reduce ? undefined : FadeIn.duration(110)}
            pointerEvents="none"
            style={[
              styles.layer,
              {
                left: selectedXY.x,
                top: selectedXY.y,
                width: sq,
                height: sq,
                backgroundColor: colors.boardSelected,
              },
            ]}
          />
        ) : null}

        {/* Legal move dots and capture rings */}
        {targets.map((target) => {
          const point = squareToXY(target.to, orientation, sq);
          if (target.capture) {
            return (
              <Animated.View
                key={`ring-${target.to}`}
                entering={reduce ? undefined : FadeIn.duration(120)}
                pointerEvents="none"
                style={[
                  styles.layer,
                  {
                    left: point.x,
                    top: point.y,
                    width: sq,
                    height: sq,
                    borderRadius: sq,
                    borderWidth: Math.max(3, sq * 0.085),
                    borderColor: colors.boardRing,
                  },
                ]}
              />
            );
          }
          const dot = sq * 0.3;
          return (
            <Animated.View
              key={`dot-${target.to}`}
              entering={reduce ? undefined : FadeIn.duration(120)}
              pointerEvents="none"
              style={[
                styles.layer,
                {
                  left: point.x + (sq - dot) / 2,
                  top: point.y + (sq - dot) / 2,
                  width: dot,
                  height: dot,
                  borderRadius: dot,
                  backgroundColor: colors.boardDot,
                },
              ]}
            />
          );
        })}

        {/* Coordinates, chess.com style: inside the edge squares */}
        {Array.from({ length: 8 }).map((_, displayRow) =>
          Array.from({ length: 8 }).map((__, displayCol) => {
            const isBottom = displayRow === 7;
            const isLeft = displayCol === 0;
            if (!isBottom && !isLeft) return null;
            const baseRow = orientation === 'b' ? 7 - displayRow : displayRow;
            const baseCol = orientation === 'b' ? 7 - displayCol : displayCol;
            const dark = (baseRow + baseCol) % 2 === 1;
            const tint = dark ? colors.boardLight : colors.boardDark;
            const file = orientation === 'b' ? 7 - displayCol : displayCol;
            const rank = orientation === 'b' ? 8 - (7 - displayRow) : 8 - displayRow;
            return (
              <View
                key={`coord-${displayRow}-${displayCol}`}
                pointerEvents="none"
                style={[
                  styles.coordWrap,
                  {
                    left: displayCol * sq,
                    top: displayRow * sq,
                    width: sq,
                    height: sq,
                  },
                ]}
              >
                {isBottom ? (
                  <Text style={[styles.coordFile, { fontSize: coordSize, color: tint }]}>
                    {String.fromCharCode(97 + file)}
                  </Text>
                ) : null}
                {isLeft ? (
                  <Text style={[styles.coordRank, { fontSize: coordSize, color: tint }]}>
                    {String(rank)}
                  </Text>
                ) : null}
              </View>
            );
          }),
        )}

        {/* Exiting captured pieces */}
        {(reduce ? [] : view.exiting).map((piece) => (
          <ExitingPiece
            key={`exit-${piece.id}-${piece.square}`}
            piece={piece}
            size={sq}
            orientation={orientation}
            squareSize={sq}
          />
        ))}

        {/* Live pieces */}
        {view.pieces.map((piece) => (
          <AnimatedPiece
            key={piece.id}
            piece={piece}
            size={sq}
            orientation={orientation}
            hidden={dragPiece ? dragPiece.id === piece.id : false}
          />
        ))}
      </View>

      {/* Piece under the finger */}
      {dragPiece ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dragPiece,
            { width: sq, height: sq, shadowColor: colors.shadow },
            dragStyle,
          ]}
        >
          <Piece type={dragPiece.type} color={dragPiece.color} size={sq} />
        </Animated.View>
      ) : null}

      {/* Promotion picker */}
      {promotion ? (
        <View style={styles.promoBackdrop}>
          <View style={[styles.promoCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text style={[styles.promoTitle, { color: colors.textMuted }]}>Promote to</Text>
            <View style={styles.promoRow}>
              {(['q', 'r', 'b', 'n'] as const).map((type: PromotionPiece) => (
                <Pressable
                  key={type}
                  accessibilityRole="button"
                  accessibilityLabel={`Promote to ${type}`}
                  onPress={() => {
                    const pending = promotion;
                    setPromotion(null);
                    setSelected(null);
                    if (pending && onMove) onMove(pending.from, pending.to, type);
                  }}
                  style={({ pressed }) => [
                    styles.promoOption,
                    { backgroundColor: colors.surfaceRaised, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Piece type={type} color={sideToMove} size={sq} />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
  },
  coordWrap: {
    position: 'absolute',
  },
  coordFile: {
    position: 'absolute',
    right: 2,
    bottom: 1,
    fontWeight: '700',
  },
  coordRank: {
    position: 'absolute',
    left: 2,
    top: 1,
    fontWeight: '700',
  },
  piece: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  exiting: {
    position: 'absolute',
  },
  dragPiece: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 20,
    elevation: 8,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  promoBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8, 12, 18, 0.55)',
    zIndex: 30,
    elevation: 12,
  },
  promoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  promoTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  promoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  promoOption: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
