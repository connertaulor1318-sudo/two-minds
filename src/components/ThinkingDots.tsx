import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useColors } from '../state/theme';

interface Props {
  active: boolean;
  color?: string;
}

/** Three dots that pulse while a side is thinking. */
export function ThinkingDots({ active, color }: Props) {
  const colors = useColors();
  const dotColor = color ?? colors.gold;
  const values = useRef([new Animated.Value(0.3), new Animated.Value(0.3), new Animated.Value(0.3)]).current;

  useEffect(() => {
    if (!active) {
      values.forEach((value) => value.setValue(0.3));
      return;
    }
    const loop = Animated.loop(
      Animated.stagger(
        140,
        values.map((value) =>
          Animated.sequence([
            Animated.timing(value, { toValue: 1, duration: 320, useNativeDriver: true }),
            Animated.timing(value, { toValue: 0.3, duration: 320, useNativeDriver: true }),
          ]),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [active, values]);

  if (!active) return <View style={styles.row} />;

  return (
    <View style={styles.row}>
      {values.map((value, index) => (
        <Animated.View
          key={index}
          style={[styles.dot, { opacity: value, backgroundColor: dotColor }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 10, gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
