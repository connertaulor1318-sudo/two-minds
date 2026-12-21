import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStyles } from '../state/theme';
import { useAppReducedMotion } from '../state/motion';
import { R, S, TYPE, type Palette } from '../design/tokens';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  raised?: boolean;
  /** Lift the card a little on mouse hover. Good for clickable or summary cards. */
  hoverable?: boolean;
}

export function Card({ children, style, raised = false, hoverable = false }: CardProps) {
  const styles = useStyles(makeStyles);
  const reduce = useAppReducedMotion();
  const [hovered, setHovered] = useState(false);
  const lift = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  if (!hoverable) {
    return <View style={[styles.card, raised && styles.raised, style]}>{children}</View>;
  }
  return (
    <Pressable
      accessible={false}
      onHoverIn={() => {
        setHovered(true);
        lift.set(reduce ? 0 : withTiming(-3, { duration: 140 }));
      }}
      onHoverOut={() => {
        setHovered(false);
        lift.set(withTiming(0, { duration: 160 }));
      }}
      style={style}
    >
      <Animated.View style={[styles.card, raised && styles.raised, hovered && styles.hovered, animated]}>
        {children}
      </Animated.View>
    </Pressable>
  );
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
      borderTopWidth: 2,
      borderTopColor: colors.accent,
      padding: S.lg,
      gap: S.md,
      shadowColor: colors.shadow,
      shadowOpacity: 0.22,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: 2,
    },
    raised: { backgroundColor: colors.surfaceRaised, borderTopColor: colors.lineStrong },
    hovered: {
      borderColor: colors.lineStrong,
      shadowOpacity: 0.32,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 12 },
    },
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
