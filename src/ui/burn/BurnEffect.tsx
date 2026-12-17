import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import {
  ASH_START,
  BLOW_START,
  BURN_END,
  BURN_START,
  buildBurnScene,
  type BurnCrack,
  type BurnParticle,
} from './model';
import type { BurnColorSet, BurnEffectProps } from './types';

/** Extra layer space around the card, so ash can fly off the card. */
const BLEED = 200;

/**
 * Position and fade of one particle at time tt (ms). It runs in the UI thread
 * worklet, so the same maths drives every frame with no JS bridge work.
 */
function particlePos(pt: BurnParticle, tt: number): { x: number; y: number; a: number } {
  'worklet';
  const age = (tt - pt.t0) / 1000;
  const aMs = tt - pt.t0;
  const k = pt.drag;
  const e = Math.exp(-k * age);
  const base = (1 - e) / k;
  let x = pt.sx + pt.vx * base;
  let y = pt.sy + pt.vy * base + (pt.gy / k) * (age - base);
  const wt = (tt - BLOW_START) / 1000 - pt.wdelay;
  if (wt > 0) {
    const kw = 1.5;
    const wd = pt.windA * (wt - (1 - Math.exp(-kw * wt)) / kw);
    x += pt.wx * wd;
    y += pt.wy * wd;
  }
  const wob = age * pt.freq + pt.ph;
  x += Math.sin(wob) * pt.turb;
  y += Math.cos(wob * 0.83 + 1.1) * pt.turb * 0.7;
  let al = aMs / 110;
  if (al > 1) al = 1;
  const left = pt.life - aMs;
  if (left < 320) al *= left / 320;
  if (al < 0) al = 0;
  return { x, y, a: al };
}

/**
 * The burn effect, drawn with plain views driven by Reanimated on the UI
 * thread. No extra native code is needed.
 * The card is covered by 20 ragged char rows with a hot glowing edge. The
 * rows cool above the burn front, then break into ash. About 130 ash flakes,
 * embers, smoke wisps and heat streaks lift off and blow off screen.
 */

const ROWS = 20;

interface RowProps {
  index: number;
  width: number;
  height: number;
  rowH: number;
  scale: number;
  progress: BurnEffectProps['progress'];
  colors: BurnColorSet;
}

function CharRow({ index, width, height, rowH, scale, progress, colors }: RowProps) {
  const style = useAnimatedStyle(() => {
    const t = progress.value;
    if (t <= BURN_START) return { opacity: 0, transform: [{ translateX: -width }] };
    const p = Math.min(1, Math.max(0, (t - BURN_START) / (BURN_END - BURN_START)));
    const pe = p * p * (3 - 2 * p);
    const yc = (index + 0.5) * rowH;
    const rag =
      (Math.sin(yc * 0.038 + t * 0.003) * 10 +
        Math.sin(yc * 0.091 - t * 0.0042 + 1.7) * 4.2 +
        Math.sin(yc * 0.185 + t * 0.006 + 0.4) * 1.6) *
      scale;
    const front = -0.42 * width + pe * 1.52 * width + (1 - yc / height) * 0.22 * width + rag;
    let x = front - width;
    if (x > 0) x = 0;
    if (x < -width) x = -width;

    // Dissolve: the char rows break away one by one after the front passes.
    const seed = ((index * 7919 + 13) % 97) / 97;
    const start = ASH_START + 60 + (index / ROWS) * 150 + seed * 360;
    const d = t - start;
    let op = 1;
    if (d > 0) op = Math.max(0, 1 - d / 560);

    return { opacity: op, transform: [{ translateX: x }] };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.row,
        { top: index * rowH, height: rowH + 0.6, width },
        style,
      ]}
    >
      <View
        style={[styles.scorch, { left: width - 2, width: 28, backgroundColor: colors.burnCharLip }]}
      />
      <View style={[styles.fill, { backgroundColor: colors.burnChar }]} />
      <View
        style={[styles.warm, { left: width - 52, width: 50, backgroundColor: colors.burnGlowDeep }]}
      />
      <View
        style={[styles.bloom, { left: width - 8, width: 12, backgroundColor: colors.burnGlowMid }]}
      />
      <View
        style={[
          styles.edge,
          {
            left: width - 2.2,
            width: 3.2,
            backgroundColor: colors.burnGlowCore,
            boxShadow: `0 0 5px ${colors.burnGlowCore}`,
          },
        ]}
      />
    </Animated.View>
  );
}

interface CrackProps {
  crack: BurnCrack;
  progress: BurnEffectProps['progress'];
  colors: BurnColorSet;
}

function Crack({ crack, progress, colors }: CrackProps) {
  const box = useMemo(() => {
    const dx = crack.x3 - crack.x1;
    const dy = crack.y3 - crack.y1;
    const len = Math.max(4, Math.sqrt(dx * dx + dy * dy));
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const mx = (crack.x1 + crack.x3) / 2;
    const my = (crack.y1 + crack.y3) / 2;
    return { left: mx - len / 2, top: my - 0.8, len, angle };
  }, [crack]);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const age = t - crack.tArrive;
    if (age <= 0) return { opacity: 0 };
    const cool = age / 850;
    if (cool >= 1) return { opacity: 0 };
    const a = Math.min(1, age / 130) * (1 - cool);
    const flick = 0.75 + 0.25 * Math.sin(t * 0.03 + crack.x1 * 0.05);
    return { opacity: 0.85 * a * flick };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.crack,
        {
          left: box.left,
          top: box.top,
          width: box.len,
          backgroundColor: colors.burnGlowCore,
          boxShadow: `0 0 4px ${colors.burnGlowMid}`,
          transform: [{ rotate: `${box.angle}deg` }],
        },
        style,
      ]}
    />
  );
}

function Ignite({
  width,
  height,
  progress,
  colors,
}: {
  width: number;
  height: number;
  progress: BurnEffectProps['progress'];
  colors: BurnColorSet;
}) {
  const style = useAnimatedStyle(() => {
    const t = progress.value;
    if (t >= 1000) return { opacity: 0 };
    const g = Math.min(1, t / 260);
    const gIn = g * g * (3 - 2 * g);
    const out = Math.min(1, Math.max(0, (t - 460) / 540));
    const gOut = 1 - out * out * (3 - 2 * out);
    const al = gIn * gOut;
    const flick = 0.9 + 0.1 * Math.sin(t * 0.04);
    return {
      opacity: Math.min(1, 0.9 * al * flick),
      transform: [{ scale: 0.55 + 0.45 * gIn }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ignite, { left: -78, top: height - 84 }, style]}
    >
      <View style={[styles.igniteOuter, { backgroundColor: colors.burnGlowDeep }]} />
      <View style={[styles.igniteMid, { backgroundColor: colors.burnGlowMid }]} />
      <View style={[styles.igniteCore, { backgroundColor: colors.burnGlowCore }]} />
    </Animated.View>
  );
}

type ParticleKind = 'ash' | 'ember' | 'smoke' | 'shimmer';

interface ParticleProps {
  pt: BurnParticle;
  kind: ParticleKind;
  progress: BurnEffectProps['progress'];
  colors: BurnColorSet;
}

function ParticleView({ pt, kind, progress, colors }: ParticleProps) {
  const size = pt.size;
  const dims = useMemo(() => {
    if (kind === 'ash') return { width: size * 2.8, height: size * 1.5, radius: size * 0.8 };
    if (kind === 'ember') return { width: size * 2.2, height: size * 2.2, radius: size * 1.1 };
    if (kind === 'smoke') return { width: size * 2.6, height: size * 2.2, radius: size * 2 };
    return { width: size * 0.9, height: size * 2.8, radius: size };
  }, [kind, size]);

  const color =
    kind === 'ash'
      ? pt.shade < 0.3
        ? colors.burnAshDark
        : pt.shade < 0.72
          ? colors.burnAsh
          : colors.burnAshLight
      : kind === 'ember'
        ? pt.shade < 0.45
          ? colors.burnEmberHot
          : colors.burnEmber
        : kind === 'smoke'
          ? colors.burnSmoke
          : colors.burnGlowCore;

  const glow =
    kind === 'ember'
      ? `0 0 ${Math.max(4, Math.round(size * 5))}px ${pt.shade < 0.45 ? colors.burnEmberHot : colors.burnEmber}`
      : undefined;

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const aMs = t - pt.t0;
    if (aMs <= 0 || aMs >= pt.life) return { opacity: 0 };
    const pos = particlePos(pt, t);
    if (pos.a <= 0) return { opacity: 0 };
    let op = pos.a * pt.alpha;
    let sc = 1;
    let sway = 0;
    if (kind === 'ash') {
      sc = 0.4 + 0.6 * Math.min(1, aMs / 140);
    } else if (kind === 'smoke') {
      sc = 1 + aMs / 1400;
    } else if (kind === 'ember') {
      op *= 0.62 + 0.38 * Math.sin(aMs * 0.022 * pt.freq + pt.ph * 3);
    } else if (kind === 'shimmer') {
      sway = Math.sin(aMs * 0.012 + pt.ph) * 4;
    }
    const rot =
      kind === 'ash' ? pt.rot0 * 57.2958 + pt.spin * 57.2958 * (aMs / 1000) : 0;
    return {
      opacity: op,
      transform: [
        { translateX: BLEED + pos.x + sway },
        { translateY: BLEED + pos.y },
        { rotate: `${rot}deg` },
        { scale: sc },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        {
          left: -dims.width / 2,
          top: -dims.height / 2,
          width: dims.width,
          height: dims.height,
          borderRadius: dims.radius,
          backgroundColor: color,
        },
        glow ? { boxShadow: glow } : null,
        style,
      ]}
    />
  );
}

export function BurnEffect({ width, height, radius, progress, colors }: BurnEffectProps) {
  const scene = useMemo(() => buildBurnScene(width, height), [width, height]);
  const rowH = Math.max(4, height / ROWS);
  // Keep the view count low, so the effect stays smooth on a phone.
  const smoke = useMemo(() => scene.smoke.slice(0, 12), [scene]);
  const shimmer = useMemo(() => scene.shimmer.slice(0, 6), [scene]);
  const ash = useMemo(() => scene.ash.slice(0, 88), [scene]);
  const embers = useMemo(() => scene.embers.slice(0, 28), [scene]);
  const cracks = useMemo(() => scene.cracks.slice(0, 12), [scene]);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.root,
        { left: -BLEED, top: -BLEED, width: width + BLEED * 2, height: height + BLEED * 2 },
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.clip, { left: BLEED, top: BLEED, width, height, borderRadius: radius }]}
      >
        <Ignite width={width} height={height} progress={progress} colors={colors} />
        {Array.from({ length: ROWS }, (_, i) => (
          <CharRow
            key={i}
            index={i}
            width={width}
            height={height}
            rowH={rowH}
            scale={scene.scale}
            progress={progress}
            colors={colors}
          />
        ))}
        {cracks.map((crack, i) => (
          <Crack key={i} crack={crack} progress={progress} colors={colors} />
        ))}
      </View>

      {smoke.map((pt, i) => (
        <ParticleView key={`s${i}`} pt={pt} kind="smoke" progress={progress} colors={colors} />
      ))}
      {shimmer.map((pt, i) => (
        <ParticleView key={`h${i}`} pt={pt} kind="shimmer" progress={progress} colors={colors} />
      ))}
      {ash.map((pt, i) => (
        <ParticleView key={`a${i}`} pt={pt} kind="ash" progress={progress} colors={colors} />
      ))}
      {embers.map((pt, i) => (
        <ParticleView key={`e${i}`} pt={pt} kind="ember" progress={progress} colors={colors} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
  },
  clip: {
    position: 'absolute',
    overflow: 'hidden',
  },
  row: {
    position: 'absolute',
    left: 0,
  },
  scorch: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    opacity: 0.4,
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    opacity: 0.98,
  },
  warm: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    opacity: 0.3,
  },
  bloom: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 6,
    opacity: 0.55,
  },
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 2,
  },
  crack: {
    position: 'absolute',
    height: 1.6,
    borderRadius: 1,
  },
  ignite: {
    position: 'absolute',
    width: 170,
    height: 170,
  },
  igniteOuter: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 170,
    height: 170,
    borderRadius: 85,
    opacity: 0.32,
  },
  igniteMid: {
    position: 'absolute',
    left: 35,
    top: 35,
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.55,
  },
  igniteCore: {
    position: 'absolute',
    left: 65,
    top: 65,
    width: 40,
    height: 40,
    borderRadius: 20,
    opacity: 0.9,
  },
  particle: {
    position: 'absolute',
  },
});
