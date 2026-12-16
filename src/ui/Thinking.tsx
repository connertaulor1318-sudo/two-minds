import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

interface Props {
  active: boolean;
  color: string;
  size?: number;
}

/** Three dots that breathe while a mind is thinking. Still when motion is reduced. */
export function ThinkingDots({ active, color, size = 5 }: Props) {
  const reduce = useReducedMotion();
  const a = useSharedValue(0.3);
  const b = useSharedValue(0.3);
  const c = useSharedValue(0.3);

  useEffect(() => {
    const dots: { sv: SharedValue<number>; delay: number }[] = [
      { sv: a, delay: 0 },
      { sv: b, delay: 140 },
      { sv: c, delay: 280 },
    ];
    if (!active || reduce) {
      dots.forEach((dot) => {
        dot.sv.value = 0.3;
      });
      return;
    }
    dots.forEach((dot) => {
      dot.sv.value = withDelay(
        dot.delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 300 }),
            withTiming(0.3, { duration: 300 }),
          ),
          -1,
          false,
        ),
      );
    });
  }, [active, reduce, a, b, c]);

  const styleA = useAnimatedStyle(() => ({ opacity: active ? a.value : 0.35 }));
  const styleB = useAnimatedStyle(() => ({ opacity: active ? b.value : 0.35 }));
  const styleC = useAnimatedStyle(() => ({ opacity: active ? c.value : 0.35 }));

  return (
    <View style={styles.row} accessibilityLabel={active ? 'Thinking' : undefined}>
      {[styleA, styleB, styleC].map((style, index) => (
        <Animated.View
          key={index}
          style={[
            { width: size, height: size, borderRadius: size / 2, backgroundColor: active ? color : '#6B7789' },
            style,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 12 },
});
