import { useState } from 'react';
import { StyleSheet, Text, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { useColors, useStyles } from '../state/theme';
import { HIT, R, S, TYPE, type Palette } from '../design/tokens';
import { Icon, type IconName } from './Icons';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Let a long label use more than one line. */
  wrapLabel?: boolean;
}

/** The one button of the app. Press it and it gives a small squeeze. */
export function Button({
  label,
  onPress,
  variant = 'secondary',
  size = 'md',
  icon,
  disabled = false,
  style,
  accessibilityLabel,
  wrapLabel = false,
}: Props) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const scale = useSharedValue(1);
  const pressIn = () => {
    if (!reduce) scale.value = withTiming(0.97, { duration: 90 });
  };
  const pressOut = () => {
    scale.value = withTiming(1, { duration: 140 });
  };
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const labelColor =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'danger'
        ? colors.danger
        : variant === 'quiet'
          ? colors.textMuted
          : colors.text;

  return (
    <Animated.View style={[style, animated, disabled && styles.disabledWrap]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        hitSlop={size === 'sm' ? 4 : 0}
        style={({ pressed }) => [
          styles.base,
          size === 'sm' && styles.small,
          variant === 'primary' && styles.primary,
          variant === 'secondary' && styles.secondary,
          variant === 'danger' && styles.danger,
          variant === 'quiet' && styles.quiet,
          hovered && !disabled && styles.hover,
          focused && !disabled && styles.focused,
          pressed && !disabled && styles.pressed,
        ]}
      >
        {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} color={labelColor} /> : null}
        <Text
          numberOfLines={wrapLabel ? undefined : 1}
          style={[
            size === 'sm' ? styles.labelSmall : styles.label,
            wrapLabel && styles.labelWrap,
            { color: labelColor },
            variant === 'primary' && styles.primaryLabel,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    disabledWrap: { opacity: 0.4 },
    base: {
      minHeight: HIT,
      paddingHorizontal: S.lg,
      paddingVertical: S.md,
      borderRadius: R.md,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: S.sm,
      borderWidth: 1,
    },
    small: {
      minHeight: 36,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.sm,
      gap: 6,
    },
    primary: { backgroundColor: colors.accent, borderColor: colors.accent },
    secondary: { backgroundColor: colors.surface, borderColor: colors.line },
    quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
    danger: { backgroundColor: 'transparent', borderColor: colors.danger },
    hover: { opacity: 0.92 },
    focused: { borderColor: colors.accent },
    pressed: { opacity: 0.82 },
    label: { ...TYPE.bodyStrong },
    labelSmall: { ...TYPE.label },
    labelWrap: { textAlign: 'center', flexShrink: 1 },
    primaryLabel: { fontWeight: '700' },
  });
