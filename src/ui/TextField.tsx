import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';

interface Props extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
}

export function TextField({ label, hint, multiline, onFocus, onBlur, ...rest }: Props) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        {...rest}
        multiline={multiline}
        placeholderTextColor={colors.textFaint}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          rest.editable === false && { opacity: 0.5 },
        ]}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    label: {
      ...TYPE.caption,
      color: colors.textMuted,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: R.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.accent,
      paddingHorizontal: S.md,
      paddingVertical: S.md,
      minHeight: 46,
      color: colors.text,
      ...TYPE.body,
    },
    focused: {
      borderColor: colors.accent,
      backgroundColor: colors.surfaceRaised,
      shadowColor: colors.accent,
      shadowOpacity: 0.28,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 0 },
    },
    multiline: { minHeight: 92, textAlignVertical: 'top' },
    hint: { ...TYPE.caption, color: colors.textFaint, lineHeight: 16 },
  });
