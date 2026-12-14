import { useCallback, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { buildLogText, logTitle } from '../src/logic/gameLog';
import { getArchive } from '../src/state/lastGame';
import { useStyles, useColors } from '../src/state/theme';
import type { Palette } from '../src/theme';
import { Button } from '../src/components/Button';
import { MoodBadge } from '../src/components/MoodBadge';
import { Avatar } from '../src/components/Avatar';
import { RADIUS, SPACING } from '../src/theme';
import type { GameArchive } from '../src/types/archive';
import type { MoveSource } from '../src/types/game';

const SOURCE_LABEL: Record<MoveSource, string> = {
  model: 'model',
  retry: 'model, second try',
  blunder: 'blunder',
  fallback: 'fallback',
  resign: 'resign',
};

export default function LogScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const [archive, setArchive] = useState<GameArchive | null>(() => getArchive());
  const [note, setNote] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setArchive(getArchive());
    }, []),
  );

  const share = async () => {
    if (!archive) return;
    const text = buildLogText(archive);
    if (Platform.OS === 'web') {
      try {
        await Clipboard.setStringAsync(text);
        setNote('The log is on the clipboard.');
      } catch {
        setNote('The log could not be copied in this browser.');
      }
      return;
    }
    try {
      await Share.share({ message: text, title: logTitle(archive) });
      setNote(null);
    } catch {
      setNote('The share sheet did not open. The log is still here.');
    }
  };

  const copy = async () => {
    if (!archive) return;
    try {
      await Clipboard.setStringAsync(buildLogText(archive));
      setNote('The log is on the clipboard.');
    } catch {
      setNote('The log could not be copied.');
    }
  };

  if (!archive || archive.moves.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>No game yet</Text>
        <Text style={styles.emptyText}>
          Play a game, then come back. Every move, both bots' lines, the mood and where the move came
          from will be here.
        </Text>
      </View>
    );
  }

  const { white, black } = archive.bots;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>{logTitle(archive)}</Text>
        <Text style={styles.result}>{archive.result ?? 'Still playing.'}</Text>
        <Text style={styles.meta}>
          {archive.moves.length} moves ·{' '}
          {archive.callCount === 1 ? '1 model call' : `${archive.callCount} model calls`}
        </Text>
      </View>

      <View style={styles.buttonRow}>
        <Button label="Share as text" variant="primary" compact style={styles.flex} onPress={() => void share()} />
        <Button label="Copy" compact style={styles.flex} onPress={() => void copy()} />
      </View>
      {note ? <Text style={styles.note}>{note}</Text> : null}

      <View style={styles.movesCard}>
        {archive.moves.map((move) => {
          const bot = move.side === 'w' ? white : black;
          return (
            <View key={`${move.ply}-${move.uci}`} style={styles.moveRow}>
              <View style={styles.moveTop}>
                <Text style={styles.moveNumber}>
                  {Math.ceil(move.ply / 2)}
                  {move.side === 'w' ? '.' : '…'}
                </Text>
                <Text style={styles.san}>{move.san}</Text>
                <Text style={styles.moveName} numberOfLines={1}>
                  {bot.persona.name}
                </Text>
                <MoodBadge mood={move.moodAfter} small />
              </View>
              {move.say.trim().length > 0 ? (
                <Text style={styles.say}>“{move.say.trim()}”</Text>
              ) : null}
              <Text style={styles.source}>
                {SOURCE_LABEL[move.source] ?? move.source}
                {move.calls > 1 ? ` · ${move.calls} calls` : ''}
                {move.reason.trim().length > 0 ? ` · ${move.reason.trim()}` : ''}
              </Text>
            </View>
          );
        })}
      </View>

      {archive.postGame ? (
        <View style={styles.postCard}>
          <Text style={styles.postTitle}>AFTER THE GAME</Text>
          <View style={styles.postLine}>
            <Avatar avatar={white.avatar} size={30} />
            <View style={styles.flex}>
              <Text style={styles.postName}>{white.persona.name}</Text>
              <Text style={styles.postText}>{archive.postGame.w}</Text>
            </View>
          </View>
          <View style={styles.postLine}>
            <Avatar avatar={black.avatar} size={30} />
            <View style={styles.flex}>
              <Text style={styles.postName}>{black.persona.name}</Text>
              <Text style={styles.postText}>{archive.postGame.b}</Text>
            </View>
          </View>
        </View>
      ) : null}

      <Text style={[styles.note, { color: colors.textDim }]}>
        Keys never appear in this log.
      </Text>
    </ScrollView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xxl },
    card: {
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: 4,
    },
    title: { color: colors.text, fontSize: 17, fontWeight: '700' },
    result: { color: colors.goldSoft, fontSize: 14, fontWeight: '600' },
    meta: { color: colors.textDim, fontSize: 12 },
    buttonRow: { flexDirection: 'row', gap: SPACING.sm },
    flex: { flex: 1 },
    note: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
    movesCard: {
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.lg,
      padding: SPACING.sm,
    },
    moveRow: { paddingVertical: 8, gap: 3, borderBottomWidth: 1, borderBottomColor: colors.line },
    moveTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    moveNumber: { color: colors.textDim, fontSize: 11, width: 26 },
    san: { color: colors.text, fontSize: 14, fontWeight: '700', minWidth: 44 },
    moveName: { color: colors.textMuted, fontSize: 11, fontWeight: '600', flex: 1 },
    say: { color: colors.text, fontSize: 13, lineHeight: 18, paddingLeft: 26 },
    source: { color: colors.textDim, fontSize: 11, paddingLeft: 26 },
    postCard: {
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: 10,
    },
    postTitle: { color: colors.gold, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
    postLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    postName: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
    postText: { color: colors.text, fontSize: 13, lineHeight: 18 },
    emptyWrap: {
      flex: 1,
      backgroundColor: colors.bg,
      padding: SPACING.lg,
      gap: 8,
      justifyContent: 'center',
    },
    emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
    emptyText: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  });
