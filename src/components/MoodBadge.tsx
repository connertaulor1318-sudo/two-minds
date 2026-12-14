import { StyleSheet, Text, View } from 'react-native';
import { MOOD_COLORS, MOOD_LABELS, RADIUS } from '../theme';
import type { Mood } from '../types/bot';

interface Props {
  mood: Mood;
  small?: boolean;
}

export function MoodBadge({ mood, small = false }: Props) {
  const color = MOOD_COLORS[mood];
  return (
    <View
      style={[
        styles.badge,
        { borderColor: color, backgroundColor: `${color}22` },
        small && styles.smallBadge,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: color }, small && styles.smallDot]} />
      <Text style={[styles.label, { color }, small && styles.smallLabel]}>{MOOD_LABELS[mood]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  smallBadge: { paddingHorizontal: 6, paddingVertical: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  smallDot: { width: 5, height: 5, marginRight: 4 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2 },
  smallLabel: { fontSize: 10 },
});
