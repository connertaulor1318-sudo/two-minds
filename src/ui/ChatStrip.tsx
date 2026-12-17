import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import type { AvatarChoice, Side } from '../types/bot';
import type { TalkLine } from '../types/game';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from './Avatar';
import { Icon } from './Icons';

interface Props {
  lines: readonly TalkLine[];
  bots: Record<Side, { name: string; avatar: AvatarChoice }>;
  onPress: () => void;
  /** Show the latest two lines (default) or just the latest one. */
  count?: number;
}

/** The live chat strip under the board. It shows the newest lines and opens the full talk. */
export function ChatStrip({ lines, bots, onPress, count = 2 }: Props) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const reduce = useReducedMotion();
  const shown = lines.slice(-count);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open the conversation"
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.85 }]}
    >
      {shown.length === 0 ? (
        <View style={styles.emptyRow}>
          <Icon name="chat" size={16} color={colors.textFaint} />
          <Text style={styles.emptyText}>The minds are watching each other.</Text>
        </View>
      ) : (
        <View style={styles.lines}>
          {shown.map((line) => {
            const bot = bots[line.side];
            return (
              <Animated.View
                key={line.id}
                entering={reduce ? undefined : FadeIn.duration(220)}
                style={styles.line}
              >
                <View style={[styles.rail, { backgroundColor: line.side === 'b' ? colors.blackSide : colors.accent }]} />
                <Monogram avatar={bot.avatar} name={bot.name} size={24} />
                <View style={styles.body}>
                  <Text style={styles.name} numberOfLines={1}>
                    {bot.name}
                    {line.phase === 'opening' ? ' · opening' : line.phase === 'closing' ? ' · after the game' : line.san ? ` · ${line.san}` : ''}
                  </Text>
                  <Text style={styles.text} numberOfLines={2}>
                    “{line.text}”
                  </Text>
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}
      <Icon name="chevron" size={16} color={colors.textFaint} />
    </Pressable>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.xs,
      paddingVertical: S.xs,
      paddingHorizontal: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      marginBottom: S.sm,
      minHeight: 52,
    },
    lines: { flex: 1, gap: 4 },
    line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    rail: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
    body: { flex: 1 },
    name: { ...TYPE.caption, color: colors.textMuted, fontSize: 10, fontWeight: '700' },
    text: { ...TYPE.caption, color: colors.text, fontSize: 12, lineHeight: 15 },
    emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
    emptyText: { ...TYPE.caption, color: colors.textFaint, fontStyle: 'italic' },
  });
