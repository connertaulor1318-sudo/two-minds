import { Children, isValidElement, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Image, Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { R, S, TYPE } from '../design/tokens';
import { desktopMessageText, useDesktopLayout } from '../design/layout';
import { outcome } from '../logic/outcome';
import { getFinish, subscribeFinish } from '../state/lastGame';
import { useColors } from '../state/theme';
import { HUMAN_ID } from '../types/bot';
import { Monogram } from './Avatar';
import { Banner } from './Banner';
import { Button } from './Button';
import { ScrollArea } from './Scrollbar';

function Spark({ i, clock, ash, color }: { i: number; clock: SharedValue<number>; ash: boolean; color: string }) {
  const motion = useAnimatedStyle(() => {
    const t = (clock.value + i * .38197) % 1;
    const x = (i % 2 ? 1 : -1) * (38 + i * 5);
    return { opacity: Math.sin(t * Math.PI), transform: [
      { translateX: x * (.55 + t) + Math.sin(t * 7 + i) * 14 },
      { translateY: (ash ? 1 : -1) * (t * 190 - (ash ? 95 : 60)) },
      { rotate: `${t * 240 + i * 41}deg` },
    ] };
  });
  return <Animated.View style={[{ position: 'absolute', backgroundColor: color, width: 3, height: 3 + i % 6, borderRadius: 2 }, motion]} />;
}

function Rating({ before, after }: { before: number; after: number }) {
  const c = useColors();
  const reduce = useReducedMotion();
  const [value, setValue] = useState(before);
  useEffect(() => {
    if (reduce || before === after) return;
    const start = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / 950);
      setValue(Math.round(after + (before - after) * (1 - t) ** 3));
      if (t === 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [before, after, reduce]);
  const score = reduce ? after : value;
  return <Text style={{ ...TYPE.bodyStrong, color: c.text, fontVariant: ['tabular-nums'] }}>{score}   <Text style={{ color: after > before ? c.success : after < before ? c.danger : c.textMuted }}>{score > before ? '+' : ''}{score - before}</Text></Text>;
}

// Keep the original game-owned rematch and log callbacks, not copies of their state transitions.
function actions(children: ReactNode): (() => void)[] {
  return Children.toArray(children).flatMap(node => {
    if (!isValidElement<{ children?: ReactNode; onPress?: () => void }>(node)) return [];
    if (node.type === Button && node.props.onPress) return [node.props.onPress];
    return node.type === View ? actions(node.props.children) : [];
  });
}

export function Result({ children, reason, back }: { children: ReactNode; reason: string; back: () => void }) {
  const finish = useSyncExternalStore(subscribeFinish, getFinish, getFinish);
  const c = useColors();
  const wide = useDesktopLayout();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const clock = useSharedValue(0);
  const locked = useRef(false);
  const once = (fn: () => void) => () => {
    if (locked.current) return;
    locked.current = true;
    fn();
  };
  const [rematch, log] = actions(children);
  const game = finish?.game;
  const end = game && outcome(game);
  const loss = end?.variant === 'loss';
  const split = end?.portraits.length === 2;
  useEffect(() => {
    if (!reduce) clock.value = withRepeat(withTiming(1, { duration: loss ? 4600 : 3200, easing: Easing.linear }), -1);
  }, [clock, loss, reduce]);
  const pulse = useAnimatedStyle(() => {
    const wave = Math.sin(clock.value * 2 * Math.PI);
    return { opacity: .78 + .2 * wave, transform: [{ translateX: split ? 46 * wave : 0 }, { scale: 1 + .07 * wave }] };
  });
  const seconds = finish ? Math.max(0, Math.floor((finish.ended - finish.game.startedAt) / 1000)) : 0;
  const accent = end?.portraits[0].profile.accent || c.accent;
  const size = split ? Math.min(102, width * .28) : 126;
  const ready = game && (game.result ?? 'Game over') === reason;
  const elo = game?.elo;
  return <Modal visible onRequestClose={once(back)}>
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollArea contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        {ready && end && <View style={{ alignItems: 'center', gap: S.md }}>
          <View pointerEvents="none" style={{ width, height: 244, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: loss ? '#0B2238' : c.surface }}>
            <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', opacity: loss ? .32 : .64 }]}>
              {end.portraits.map(bot => <View key={bot.side} style={{ flex: 1 }}>
                {bot.profile.bannerPhoto ? <Image source={{ uri: bot.profile.bannerPhoto }} style={StyleSheet.absoluteFill} /> : <Banner style={bot.profile.banner} width={width / end.portraits.length} height={244} />}
              </View>)}
            </View>
            <Animated.View style={[{ position: 'absolute', width: width + 150, height: 320 }, pulse]}>
              <Svg width="100%" height="100%"><Defs>
                {split ? <LinearGradient id="a"><Stop offset="0" stopColor={accent} /><Stop offset=".5" stopColor={c.surface} stopOpacity={.25} /><Stop offset="1" stopColor={end.portraits[1].profile.accent || c.success} /></LinearGradient> :
                  <RadialGradient id="a"><Stop offset="0" stopColor={loss ? '#9FD3EE' : accent} /><Stop offset=".45" stopColor={accent} stopOpacity={loss ? .2 : .75} /><Stop offset="1" stopColor={accent} stopOpacity={0} /></RadialGradient>}
              </Defs><Rect width="100%" height="100%" fill="url(#a)" /></Svg>
            </Animated.View>
            {!split && !reduce && Array.from({ length: 24 }, (_, i) => <Spark key={i} i={i} clock={clock} ash={loss} color={i % 3 ? loss ? '#9FD3EE' : c.whiteSide : c.burnEmberHot} />)}
            <View style={{ flexDirection: 'row', width: '100%' }}>
              {end.portraits.map(bot => <View key={bot.side} style={{ flex: 1, alignItems: 'center', gap: S.md }}>
                <Animated.View entering={reduce ? undefined : ZoomIn.duration(480)} style={{ padding: S.xs, backgroundColor: c.bg, borderRadius: R.pill, borderWidth: 3, borderColor: bot.profile.accent || c.accent }}>
                  <Monogram avatar={bot.avatar} name={bot.persona.name} size={size} />
                </Animated.View>
                <Text numberOfLines={1} style={{ ...TYPE.label, maxWidth: '92%', padding: S.sm, backgroundColor: c.surface, color: c.text, borderRadius: R.md }}>{bot.persona.name}</Text>
              </View>)}
            </View>
          </View>
          <Text style={{ ...TYPE.overline, color: c.textMuted }}>{game.resigned ? 'RESIGNATION' : 'FINAL POSITION'}   ·   {game.winner === 'w' ? '1 – 0' : game.winner === 'b' ? '0 – 1' : end.variant === 'draw' ? '½ – ½' : '—'}</Text>
          <Animated.Text accessibilityRole="header" entering={reduce ? undefined : ZoomIn.delay(120).springify().damping(15)} style={{ ...TYPE.display, color: c.text, textAlign: 'center' }}>{end.title}</Animated.Text>
          <Text style={{ ...TYPE.body, color: c.textMuted, textAlign: 'center', paddingHorizontal: S.xl }}>{reason}</Text>
          <View style={{ width: '90%', maxWidth: 480, padding: S.lg, gap: S.md, backgroundColor: c.surface, borderRadius: R.lg }}>
            <Text style={{ ...TYPE.overline, color: c.textMuted }}>{game.moves.length} MOVES    ·    {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}    ·    ELO</Text>
            {[game.bots.white, game.bots.black].map((bot, i) => {
              const human = bot.id === HUMAN_ID;
              const line = game.postGame?.[bot.side] || (loss && !human && game.conversation?.filter(l => l.side === bot.side && l.speaker !== 'human').pop()?.text);
              return <View key={bot.side} style={{ gap: S.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                  <Monogram name={bot.persona.name} avatar={bot.avatar} size={28} />
                  <Text numberOfLines={1} style={{ ...TYPE.label, color: c.text, flex: 1 }}>{human ? 'You · estimated' : bot.persona.name}</Text>
                  {elo && <Rating before={i ? elo.blackBefore : elo.whiteBefore} after={i ? elo.blackAfter : elo.whiteAfter} />}
                </View>
                {line ? <Text style={{ ...TYPE.body, ...(wide ? desktopMessageText : null), color: c.textMuted }}>“{line}”</Text> : null}
              </View>;
            })}
          </View>
        </View>}
      </ScrollArea>
      <View style={{ padding: S.lg, gap: S.sm }}>
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {rematch && <Button style={{ flex: 1 }} label="Rematch" variant="primary" onPress={once(rematch)} />}
          {log && <Button style={{ flex: 1 }} label="Review log" onPress={once(log)} />}
        </View>
        <Button label="Back to the table" variant="quiet" onPress={once(back)} />
      </View>
    </SafeAreaView>
  </Modal>;
}
