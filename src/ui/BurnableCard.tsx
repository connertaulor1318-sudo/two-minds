import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { R, S } from '../design/tokens';
import { useColors, useStyles } from '../state/theme';
import type { Palette } from '../design/tokens';

const BURN_MS = 2100;
const PARTICLES = 16;

interface ParticleProps {
  progress: { value: number };
  index: number;
  width: number;
  height: number;
  ember: string;
  ash: string;
}

/** One small ember or ash flake. It waits, then blows away to the right. */
function Particle({ progress, index, width, height, ember, ash }: ParticleProps) {
  const size = 3 + (index % 4) * 1.5;
  const left = (((index * 37) % 100) / 100) * Math.max(1, width);
  const top = (((index * 53) % 100) / 100) * Math.max(1, height);
  const isEmber = index % 4 === 0;
  const animated = useAnimatedStyle(() => {
    const start = 0.42 + (index % 5) * 0.05;
    const t = Math.min(1, Math.max(0, (progress.value - start) / (1 - start)));
    const eased = t * t * (3 - 2 * t);
    const angle = (index * 137.508 * Math.PI) / 180;
    const spreadX = width * 0.45 + 90;
    const spreadY = height * 0.55 + 30;
    const wind = width * 0.8 + 220;
    const x = (Math.cos(angle) * spreadX + wind) * eased;
    const y = (Math.sin(angle) * spreadY - 18) * eased;
    const opacity = t <= 0 ? 0 : t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [
        { translateX: x },
        { translateY: y },
        { scale: 1.2 - eased * 0.9 },
        { rotate: `${eased * 220 + index * 20}deg` },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        baseStyles.particle,
        {
          left,
          top,
          width: size,
          height: size,
          borderRadius: isEmber ? size / 2 : 1.5,
          backgroundColor: isEmber ? ember : ash,
        },
        animated,
      ]}
    />
  );
}

interface BurnableCardProps {
  children: ReactNode;
  burning: boolean;
  onFinished: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * A card that can burn in place: ignite glow, char to ash, crumble, then blow
 * away off-screen with glowing embers. Runs for about 2.1 seconds.
 * The caller skips it when reduce motion is on.
 */
export function BurnableCard({ children, burning, onFinished, style }: BurnableCardProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const { width } = useWindowDimensions();
  const progress = useSharedValue(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;
  const notifyFinished = useCallback(() => {
    finishedRef.current();
  }, []);

  useEffect(() => {
    if (!burning) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: BURN_MS, easing: Easing.inOut(Easing.quad) }, (done) => {
      if (done) runOnJS(notifyFinished)();
    });
    return () => {
      cancelAnimation(progress);
    };
  }, [burning, progress, notifyFinished]);

  const cardStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.78, 1], [1, 1, 0], 'clamp'),
      transform: [
        { translateX: interpolate(p, [0.62, 1], [0, width + 260], 'clamp') },
        { translateY: interpolate(p, [0.5, 1], [0, -28], 'clamp') },
        { rotate: `${interpolate(p, [0.5, 1], [0, -5], 'clamp')}deg` },
        { scale: interpolate(p, [0, 0.12, 0.5, 0.72, 1], [1, 1.012, 0.97, 0.985, 0.9], 'clamp') },
      ],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.08, 0.2, 0.36, 0.52, 0.72], [0, 0.55, 0.3, 0.5, 0.28, 0], 'clamp'),
  }));
  const charStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.12, 0.5], [0, 0.94], 'clamp'),
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.28, 0.62], [1, 0.12], 'clamp'),
  }));

  return (
    <View
      onLayout={(event) => {
        const next = event.nativeEvent.layout;
        setSize({ width: next.width, height: next.height });
      }}
    >
      <Animated.View style={[styles.card, style, cardStyle]} pointerEvents={burning ? 'none' : 'auto'}>
        <Animated.View style={[styles.content, contentStyle]}>{children}</Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[styles.overlay, { backgroundColor: colors.ember }, glowStyle]}
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.overlay, { backgroundColor: colors.ash }, charStyle]}
        />
      </Animated.View>
      {burning && size.width > 0 ? (
        <View pointerEvents="none" style={baseStyles.particleLayer}>
          {Array.from({ length: PARTICLES }, (_, index) => (
            <Particle
              key={index}
              progress={progress}
              index={index}
              width={size.width}
              height={size.height}
              ember={colors.ember}
              ash={colors.ash}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const FILL = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

const baseStyles = StyleSheet.create({
  particle: { position: 'absolute' },
  particleLayer: { ...FILL, zIndex: 2 },
});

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
    content: { gap: S.md },
    overlay: {
      ...FILL,
      borderRadius: R.lg - 1,
    },
  });
