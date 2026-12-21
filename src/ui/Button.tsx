import { useState } from 'react';
import { StyleSheet, Text, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useColors, useStyles } from '../state/theme';
import { HIT, R, S, TYPE, type Palette } from '../design/tokens';
import { useAppReducedMotion } from '../state/motion';
import { Icon, type IconName } from './Icons';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'ghost' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Let a long label use more than one line. */
  wrapLabel?: boolean;
}

/** The one button of the app. Hover, press and focus all give clear feedback. */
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
  const reduce = useAppReducedMotion();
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
        : variant === 'quiet' || variant === 'ghost'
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
          (variant === 'quiet' || variant === 'ghost') && styles.quiet,
          hovered && !disabled && styles.hover,
          hovered && !disabled && variant === 'secondary' && styles.secondaryHover,
          hovered && !disabled && variant === 'primary' && styles.primaryHover,
          hovered && !disabled && variant === 'danger' && styles.dangerHover,
          hovered && !disabled && (variant === 'quiet' || variant === 'ghost') && styles.quietHover,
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

interface IconButtonProps {
  icon: IconName;
  /** Used as the accessibility label and as the tooltip text. */
  label: string;
  onPress: () => void;
  variant?: 'surface' | 'ghost' | 'primary' | 'danger';
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  showTooltip?: boolean;
}

/** A square icon button with a tooltip. Use it for back, menu and close buttons. */
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'surface',
  size = 40,
  disabled = false,
  style,
  showTooltip = true,
}: IconButtonProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const color =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'danger'
        ? colors.danger
        : variant === 'ghost'
          ? colors.textMuted
          : colors.text;
  return (
    <View style={[styles.iconButtonWrap, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        style={({ pressed }) => [
          styles.iconButton,
          { width: size, height: size, borderRadius: size >= 40 ? 12 : 10 },
          variant === 'primary' && styles.iconPrimary,
          variant === 'danger' && styles.iconDanger,
          variant === 'ghost' && styles.iconGhost,
          hovered && !disabled && styles.iconHover,
          focused && !disabled && styles.focused,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabledWrap,
        ]}
      >
        <Icon name={icon} size={Math.round(size * 0.5)} color={color} />
      </Pressable>
      {showTooltip && hovered && !disabled ? (
        <View pointerEvents="none" style={[styles.tooltip, { backgroundColor: colors.text }]}>
          <Text style={[styles.tooltipText, { color: colors.bg }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    disabledWrap: { opacity: 0.42 },
    base: {
      minHeight: HIT,
      paddingHorizontal: S.lg,
      paddingVertical: S.sm + 2,
      borderRadius: R.md,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: S.sm,
      borderWidth: 1,
      shadowColor: colors.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 1,
    },
    small: {
      minHeight: 36,
      paddingHorizontal: S.md,
      paddingVertical: S.xs + 2,
      borderRadius: R.sm + 2,
      gap: 6,
    },
    primary: { backgroundColor: colors.accent, borderColor: colors.accent },
    secondary: { backgroundColor: colors.surface, borderColor: colors.line },
    quiet: { backgroundColor: 'transparent', borderColor: 'transparent', shadowOpacity: 0, elevation: 0 },
    danger: { backgroundColor: 'transparent', borderColor: colors.danger },
    hover: { shadowOpacity: 0.24, shadowRadius: 10 },
    primaryHover: { borderColor: colors.whiteSide, shadowOpacity: 0.32 },
    secondaryHover: { backgroundColor: colors.surfaceRaised, borderColor: colors.lineStrong },
    dangerHover: { backgroundColor: `${colors.danger}18`, borderColor: colors.danger },
    quietHover: { backgroundColor: colors.surface, borderColor: colors.line },
    focused: {
      borderColor: colors.accent,
      shadowColor: colors.accent,
      shadowOpacity: 0.45,
      shadowRadius: 6,
    },
    pressed: { opacity: 0.86 },
    label: { ...TYPE.bodyStrong },
    labelSmall: { ...TYPE.label },
    labelWrap: { textAlign: 'center', flexShrink: 1 },
    primaryLabel: { fontWeight: '800', letterSpacing: 0.1 },
    iconButtonWrap: { position: 'relative', zIndex: 20 },
    iconButton: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      shadowColor: colors.shadow,
      shadowOpacity: 0.14,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    iconPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
    iconDanger: { backgroundColor: 'transparent', borderColor: `${colors.danger}88` },
    iconGhost: { backgroundColor: 'transparent', borderColor: 'transparent', shadowOpacity: 0, elevation: 0 },
    iconHover: {
      backgroundColor: colors.surfaceRaised,
      borderColor: colors.lineStrong,
      shadowOpacity: 0.25,
    },
    tooltip: {
      position: 'absolute',
      top: '100%',
      alignSelf: 'center',
      marginTop: 7,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      zIndex: 400,
      elevation: 20,
      shadowColor: colors.shadow,
      shadowOpacity: 0.3,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    tooltipText: { ...TYPE.caption, fontWeight: '700', fontSize: 11 },
  });
