import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors, useStyles } from '../state/theme';
import { MOOD_COLORS, MOOD_LABELS, R, S, TYPE, type Palette } from '../design/tokens';
import type { Mood, Side } from '../types/bot';
import { sideLabel } from '../types/bot';

interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  small?: boolean;
}

export function Chip({ label, active = false, onPress, disabled = false, small = false }: ChipProps) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      disabled={disabled || !onPress}
      hitSlop={{ top: small ? 6 : 4, bottom: small ? 6 : 4, left: 2, right: 2 }}
      style={({ pressed }) => [
        styles.chip,
        small && styles.chipSmall,
        active && styles.chipActive,
        hovered && !disabled && !active && styles.chipHover,
        hovered && !disabled && active && styles.chipActiveHover,
        focused && styles.chipFocused,
        pressed && !disabled && styles.chipPressed,
        disabled && { opacity: 0.45 },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[small ? styles.chipTextSmall : styles.chipText, active && { color: colors.accent, fontWeight: '700' }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function SegmentOption<T extends string>({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={{ top: 3, bottom: 3 }}
      style={({ pressed }) => [
        styles.segment,
        hovered && !active && styles.segmentHover,
        active && styles.segmentActive,
        focused && styles.segmentFocused,
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text style={[styles.segmentText, active && { color: colors.onAccent }, active && styles.segmentTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A two-or-more-way switch with one active pill. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.segmented}>
      {options.map((option) => (
        <SegmentOption
          key={option.value}
          label={option.label}
          active={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

interface StepperProps {
  label: string;
  text: string;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease?: boolean;
  canIncrease?: boolean;
}

export function Stepper({ label, text, onDecrease, onIncrease, canDecrease = true, canIncrease = true }: StepperProps) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperButtons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          onPress={onDecrease}
          disabled={!canDecrease}
          hitSlop={3}
          style={({ pressed }) => [styles.stepButton, !canDecrease && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.stepGlyph}>−</Text>
        </Pressable>
        <Text style={styles.stepValue}>{text}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          onPress={onIncrease}
          disabled={!canIncrease}
          hitSlop={3}
          style={({ pressed }) => [styles.stepButton, !canIncrease && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.stepGlyph}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function MoodTag({ mood, small = false }: { mood: Mood; small?: boolean }) {
  const color = MOOD_COLORS[mood];
  return (
    <View
      style={[
        tagStyles.tag,
        { borderColor: `${color}55`, backgroundColor: `${color}1A` },
        small && tagStyles.small,
      ]}
    >
      <View style={[tagStyles.dot, { backgroundColor: color }]} />
      <Text style={[tagStyles.text, { color }, small && tagStyles.smallText]}>{MOOD_LABELS[mood]}</Text>
    </View>
  );
}

export function SideTag({ side, small = false }: { side: Side; small?: boolean }) {
  const colors = useColors();
  const color = side === 'w' ? colors.whiteSide : colors.blackSide;
  return (
    <View style={[tagStyles.tag, { borderColor: colors.lineStrong, backgroundColor: colors.surfaceRaised }, small && tagStyles.small]}>
      <View style={[tagStyles.dot, { backgroundColor: color, borderWidth: 1, borderColor: colors.textFaint }]} />
      <Text style={[tagStyles.text, { color }, small && tagStyles.smallText]}>{sideLabel(side)}</Text>
    </View>
  );
}

const tagStyles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: R.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 5,
  },
  small: { paddingHorizontal: 6, paddingVertical: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  smallText: { fontSize: 10 },
});

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    chip: {
      minHeight: 34,
      paddingHorizontal: S.md,
      paddingVertical: 6,
      borderRadius: R.pill,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
      justifyContent: 'center',
    },
    chipSmall: { minHeight: 30, paddingHorizontal: 10, paddingVertical: 4 },
    chipActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    chipActiveHover: { borderColor: colors.accent, backgroundColor: colors.accentSoft, opacity: 0.92 },
    chipHover: { borderColor: colors.lineStrong, backgroundColor: colors.surface },
    chipFocused: { borderColor: colors.accent, shadowColor: colors.accent, shadowOpacity: 0.35, shadowRadius: 4 },
    chipPressed: { opacity: 0.78 },
    chipText: { ...TYPE.label, color: colors.textMuted, fontSize: 12 },
    chipTextSmall: { ...TYPE.caption, color: colors.textMuted, fontWeight: '600' },
    segmented: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 3,
      gap: 3,
    },
    segment: {
      flex: 1,
      minHeight: 38,
      borderRadius: R.sm,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: S.sm,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    segmentHover: { backgroundColor: colors.surfaceRaised, borderColor: colors.line },
    segmentActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    segmentFocused: { borderColor: colors.accent, shadowColor: colors.accent, shadowOpacity: 0.4, shadowRadius: 4 },
    segmentText: { ...TYPE.label, color: colors.textMuted },
    segmentTextActive: { fontWeight: '800' },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
      gap: S.sm,
    },
    stepperLabel: { ...TYPE.label, color: colors.textMuted, flex: 1 },
    stepperButtons: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
    stepButton: {
      width: 38,
      height: 38,
      borderRadius: R.sm,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepGlyph: { color: colors.text, fontSize: 18, fontWeight: '600', lineHeight: 20 },
    stepValue: { ...TYPE.label, color: colors.text, minWidth: 48, textAlign: 'center' },
  });
