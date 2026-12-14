import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import type { TableLine } from '../logic/engine';
import { useColors, useStyles } from '../state/theme';
import { MOOD_COLORS, RADIUS, type Palette } from '../theme';

interface Props {
  lines: TableLine[];
}

/** The strip under the board where the two bots trade lines. */
export function TableTalk({ lines }: Props) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const ref = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [lines.length]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>TABLE TALK</Text>
      {lines.length === 0 ? (
        <Text style={styles.empty}>The bots are watching each other.</Text>
      ) : (
        <ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {lines.map((line) => (
            <View key={`${line.ply}-${line.side}`} style={styles.bubble}>
              <View style={styles.bubbleTop}>
                <Text style={[styles.name, { color: line.side === 'w' ? colors.white : colors.goldSoft }]}>
                  {line.name}
                </Text>
                <Text style={styles.san}>{line.san}</Text>
              </View>
              <Text style={styles.say} numberOfLines={4}>
                “{line.say}”
              </Text>
              <View style={[styles.moodDot, { backgroundColor: MOOD_COLORS[line.mood] }]} />
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: 8 },
    title: { color: colors.textDim, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
    empty: { color: colors.textDim, fontStyle: 'italic', fontSize: 13 },
    strip: { gap: 10, paddingRight: 8 },
    bubble: {
      width: 220,
      backgroundColor: colors.panel,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 10,
      gap: 6,
    },
    bubbleTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    name: { fontSize: 12, fontWeight: '700' },
    san: { color: colors.textDim, fontSize: 11, fontWeight: '600' },
    say: { color: colors.text, fontSize: 13, lineHeight: 18 },
    moodDot: { position: 'absolute', right: 8, bottom: 8, width: 6, height: 6, borderRadius: 3 },
  });
