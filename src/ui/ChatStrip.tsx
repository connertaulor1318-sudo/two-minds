import { useRoute } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import type { AvatarChoice, Side } from '../types/bot';
import type { TalkLine } from '../types/game';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { desktopMessageName, desktopMessageText, useDesktopLayout } from '../design/layout';
import { Monogram } from './Avatar';
import { Icon } from './Icons';
import { atLatestLine } from './chatScroll';
import { ScrollArea } from './Scrollbar';
import { SCROLLBAR } from './scrollbarCore';

interface Props {
  lines: readonly TalkLine[];
  bots: Record<Side, { name: string; avatar: AvatarChoice }>;
  onPress: () => void;
  /** Number of lines in the tournament preview. */
  count?: number;
  /** On desktop the game chat fills the side panel instead of a short strip. */
  fill?: boolean;
}

export function ChatStrip({ lines, bots, onPress, count = 2, fill = false }: Props) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const wide = useDesktopLayout();
  const reduce = useReducedMotion();
  const table = useRoute().name === 'game';
  const scroll = useRef<ComponentRef<typeof ScrollArea>>(null);
  const follow = useRef(true);
  const shown = table ? lines : lines.slice(-count);
  const content = shown.length === 0 ? (
    <View style={styles.emptyRow}>
      <Icon name="chat" size={16} color={colors.textFaint} />
      <Text style={styles.emptyText}>The minds are watching each other.</Text>
    </View>
  ) : (
    <View style={table ? [styles.history, wide && styles.historyWide] : [styles.lines, wide && styles.linesWide]}>
      {shown.map((line) => {
        const bot = bots[line.side];
        return (
          <Animated.View
            key={line.id}
            entering={reduce ? undefined : FadeIn.duration(220)}
            style={[styles.line, wide && styles.lineWide]}
          >
            <View style={[styles.rail, { backgroundColor: line.side === 'b' ? colors.blackSide : colors.accent }]} />
            <Monogram avatar={bot.avatar} name={bot.name} size={wide ? 28 : 24} />
            <View style={styles.body}>
              <Text style={[styles.name, wide && styles.nameWide]} numberOfLines={1}>
                {bot.name}
                {line.phase === 'opening' ? ' · opening' : line.phase === 'closing' ? ' · after the game' : line.san ? ` · ${line.san}` : ''}
              </Text>
              <Text style={[styles.text, wide && styles.textWide]} numberOfLines={table ? undefined : 2}>
                “{line.text}”
              </Text>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );

  if (table) {
    return (
      <View style={[styles.wrap, styles.table, fill && styles.tableFill]}>
        <ScrollArea
          ref={scroll}
          gutter={SCROLLBAR.gutter}
          accessibilityLabel="Conversation"
          contentContainerStyle={styles.content}
          onScroll={({ nativeEvent }) => { follow.current = atLatestLine(nativeEvent); }}
          onContentSizeChange={() => {
            if (!lines.length) follow.current = true;
            if (follow.current) scroll.current?.scrollToEnd({ animated: false });
          }}
        >
          {content}
        </ScrollArea>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open the conversation"
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.85 }]}
    >
      {content}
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
    table: { height: 104, flexDirection: 'column', alignItems: 'stretch' },
    tableFill: { height: undefined, flex: 1, marginBottom: 0, minHeight: 110, borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 0 },
    tableFillContent: { flexGrow: 1, justifyContent: 'flex-end', paddingVertical: S.xs },
    content: { flexGrow: 1, justifyContent: 'flex-end' },
    history: { gap: 4 },
    historyWide: { gap: S.md },
    lines: { flex: 1, gap: 4 },
    linesWide: { gap: S.sm },
    line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    lineWide: { alignItems: 'flex-start', gap: S.sm, paddingVertical: 3 },
    rail: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
    body: { flex: 1, minWidth: 0 },
    name: { ...TYPE.caption, color: colors.textMuted, fontSize: 10, fontWeight: '700' },
    nameWide: { ...TYPE.caption, ...desktopMessageName, color: colors.textMuted, fontWeight: '700' },
    text: { ...TYPE.caption, color: colors.text, fontSize: 12, lineHeight: 15 },
    textWide: { ...TYPE.body, ...desktopMessageText, color: colors.text },
    emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
    emptyText: { ...TYPE.caption, color: colors.textFaint, fontStyle: 'italic' },
  });
