import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { useScrollbar } from './Scrollbar';

interface Props extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
}

export function TextField({ label, hint, multiline, onFocus, onBlur, ...rest }: Props) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // On web a multiline field is a textarea. Give it the custom scrollbar so no
  // white browser bar shows when the text is long.
  const showScrollbar = Boolean(multiline) && Platform.OS === 'web';
  const inputScroll = useScrollbar((offset) => {
    const node = inputRef.current as unknown as { scrollTop?: number } | null;
    if (node) node.scrollTop = offset;
  }, showScrollbar);
  const report = inputScroll.reportMetrics;

  useEffect(() => {
    if (!showScrollbar) return;
    const node = inputRef.current as unknown as {
      scrollTop: number;
      scrollHeight: number;
      clientHeight: number;
      addEventListener?: (type: string, fn: () => void, options?: { passive?: boolean }) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
    } | null;
    if (!node || typeof node.addEventListener !== 'function') return;
    const sync = () =>
      report({ offset: node.scrollTop, content: node.scrollHeight, viewport: node.clientHeight });
    sync();
    node.addEventListener('scroll', sync, { passive: true });
    return () => node.removeEventListener?.('scroll', sync);
  }, [report, rest.value, showScrollbar]);

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View ref={inputScroll.containerRef as never} style={styles.inputShell}>
        <TextInput
          {...rest}
          ref={inputRef}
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
            showScrollbar && styles.multilineWeb,
            focused && styles.focused,
            rest.editable === false && { opacity: 0.5 },
          ]}
        />
        {inputScroll.overlay}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    inputShell: { position: 'relative' },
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
    multilineWeb: { paddingRight: 20 },
    hint: { ...TYPE.caption, color: colors.textFaint, lineHeight: 16 },
  });
