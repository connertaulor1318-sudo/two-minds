import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { R, S, type Palette } from '../design/tokens';
import { useColors, useStyles } from '../state/theme';
import { BURN_DURATION, CARD_FADE_END, CARD_FADE_START } from './burn/model';
import { BurnEffect } from './burn/BurnEffect';

interface BurnableCardProps {
  children: ReactNode;
  burning: boolean;
  onFinished: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * A card that burns in place. The burn is drawn over the card with views
 * moved by Reanimated on the UI thread: a ragged ember front chars the card,
 * the char breaks into ash, then a gust blows it all off screen. The card
 * itself does not move or slide.
 * The caller skips the animation when reduce motion is on.
 */
export function BurnableCard({ children, burning, onFinished, style }: BurnableCardProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const progress = useSharedValue(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;
  // Set once per burn, so a confirmed burn finishes only once.
  const completedRef = useRef(false);
  const notifyFinished = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    finishedRef.current();
  }, []);

  useEffect(() => {
    if (!burning) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    completedRef.current = false;
    progress.value = 0;
    progress.value = withTiming(
      BURN_DURATION,
      { duration: BURN_DURATION, easing: Easing.linear },
      (done) => {
        if (done) runOnJS(notifyFinished)();
      },
    );
    return () => {
      cancelAnimation(progress);
      // The card left the screen or another card took over the burn.
      // The player already confirmed it, so finish the burn now.
      if (!completedRef.current) {
        completedRef.current = true;
        runOnJS(finishedRef.current)();
      }
    };
  }, [burning, progress, notifyFinished]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [CARD_FADE_START, CARD_FADE_END], [1, 0], 'clamp'),
  }));

  const ready = size.width > 1 && size.height > 1;

  return (
    <View
      onLayout={(event) => {
        const next = event.nativeEvent.layout;
        setSize((current) =>
          current.width === next.width && current.height === next.height
            ? current
            : { width: next.width, height: next.height },
        );
      }}
    >
      <Animated.View style={[styles.card, style, cardStyle]} pointerEvents={burning ? 'none' : 'auto'}>
        {children}
      </Animated.View>
      {burning && ready ? (
        <View pointerEvents="none" style={styles.effectLayer}>
          <BurnEffect
            width={size.width}
            height={size.height}
            radius={R.lg}
            progress={progress}
            colors={colors}
          />
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: S.lg,
      gap: S.md,
    },
    effectLayer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 5,
    },
  });
