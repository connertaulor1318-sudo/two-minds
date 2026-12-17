import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { evalPosition } from '../logic/eval';
import type { Orientation } from '../logic/boardCoords';
import { useColors } from '../state/theme';

const LIGHT_BAR = '#EFE7D6';
const DARK_BAR = '#1A2230';

interface Props {
  fen: string;
  height: number;
  orientation?: Orientation;
}

/**
 * A standard chess evaluation bar: light for White, dark for Black.
 * The White part grows from White's side of the board.
 * The score is computed on the phone by src/logic/eval.ts, with no network.
 */
export function EvalBar({ fen, height, orientation = 'w' }: Props) {
  const colors = useColors();
  const ev = useMemo(() => evalPosition(fen), [fen]);
  const barHeight = Math.max(36, height - 20);
  const whiteHeight = Math.max(2, Math.min(barHeight - 2, Math.round(barHeight * ev.whiteFraction)));
  const darkHeight = barHeight - whiteHeight;
  const whiteAtBottom = orientation === 'w';

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Evaluation ${ev.text}. ${ev.label}`}
    >
      <View
        style={[
          styles.bar,
          { height: barHeight, borderColor: colors.lineStrong, backgroundColor: DARK_BAR },
        ]}
      >
        {whiteAtBottom ? (
          <>
            <View style={{ height: darkHeight, backgroundColor: DARK_BAR }} />
            <View style={{ height: whiteHeight, backgroundColor: LIGHT_BAR }} />
          </>
        ) : (
          <>
            <View style={{ height: whiteHeight, backgroundColor: LIGHT_BAR }} />
            <View style={{ height: darkHeight, backgroundColor: DARK_BAR }} />
          </>
        )}
      </View>
      <Text style={[styles.score, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {ev.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bar: {
    width: 14,
    borderRadius: 7,
    borderWidth: 1,
    overflow: 'hidden',
  },
  score: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    textAlign: 'center',
    width: 28,
  },
});

/** Width taken by the eval bar and its gap next to the board. */
export const EVAL_BAR_SPACE = 34;
