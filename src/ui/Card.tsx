import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  raised?: boolean;
}

export function Card({ children, style, raised = false }: CardProps) {
  const styles = useStyles(makeStyles);
  return <View style={[styles.card, raised && styles.raised, style]}>{children}</View>;
}

export function SectionTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const styles = useStyles(makeStyles);
  return <Text style={[styles.sectionTitle, style]}>{children}</Text>;
}

export function Hint({ children }: { children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return <Text style={styles.hint}>{children}</Text>;
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      borderTopColor: colors.accent,
      padding: S.lg,
      gap: S.md,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    raised: { backgroundColor: colors.surfaceRaised, borderTopColor: colors.lineStrong },
    sectionTitle: {
      ...TYPE.overline,
      color: colors.textFaint,
      textTransform: 'uppercase',
    },
    hint: {
      ...TYPE.caption,
      color: colors.textFaint,
      lineHeight: 17,
    },
  });
