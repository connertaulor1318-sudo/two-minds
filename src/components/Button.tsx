import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { useStyles } from '../state/theme';
import { RADIUS, type Palette } from '../theme';

type Variant = 'primary' | 'ghost' | 'danger' | 'quiet';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  style?: ViewStyle;
  compact?: boolean;
}

export function Button({ label, onPress, variant = 'ghost', disabled, style, compact }: Props) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        variant === 'primary' && styles.primary,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        variant === 'quiet' && styles.quiet,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          compact && styles.compactLabel,
          variant === 'primary' && styles.primaryLabel,
          variant === 'danger' && styles.dangerLabel,
          variant === 'quiet' && styles.quietLabel,
          disabled && styles.disabledLabel,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    base: {
      borderRadius: RADIUS.md,
      paddingVertical: 12,
      paddingHorizontal: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.panelAlt,
    },
    compact: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: RADIUS.sm },
    primary: { backgroundColor: colors.gold, borderColor: colors.gold },
    ghost: { backgroundColor: colors.panel, borderColor: colors.line },
    danger: { backgroundColor: 'transparent', borderColor: colors.danger },
    quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
    pressed: { opacity: 0.72 },
    disabled: { opacity: 0.4 },
    label: { color: colors.text, fontSize: 15, fontWeight: '600' },
    compactLabel: { fontSize: 13 },
    primaryLabel: { color: '#1A140A' },
    dangerLabel: { color: colors.danger },
    quietLabel: { color: colors.textMuted },
    disabledLabel: { color: colors.textDim },
  });
