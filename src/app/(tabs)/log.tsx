import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import type { GameArchive } from '../../types/archive';
import type { MoveRecord } from '../../types/game';
import { buildLogText, logTitle } from '../../logic/gameLog';
import { getArchive } from '../../state/lastGame';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Monogram } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { MoodTag, SideTag } from '../../ui/Controls';
import { Icon } from '../../ui/Icons';

const SOURCE_LABEL: Record<MoveRecord['source'], string> = {
  model: 'model',
  retry: 'model, second try',
  blunder: 'blunder',
  fallback: 'fallback',
  resign: 'resign',
  manual: 'played by hand',
};

export default function LogScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const [archive, setArchive] = useState<GameArchive | null>(() => getArchive());
  const [selectedPly, setSelectedPly] = useState<number | null>(null);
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
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Icon name="log" size={28} color={colors.textFaint} />
          </View>
          <Text style={styles.emptyTitle}>No game yet</Text>
          <Text style={styles.emptyText}>
            Play a game, then come back. Every move, both minds' lines, the mood and where the
            move came from will be here.
          </Text>
          <Button label="Go to the table" onPress={() => router.push('/')} variant="secondary" />
        </View>
      </SafeAreaView>
    );
  }

  const { white, black } = archive.bots;
  const rows: { number: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (let index = 0; index < archive.moves.length; index += 2) {
    rows.push({
      number: Math.floor(index / 2) + 1,
      white: archive.moves[index],
      black: archive.moves[index + 1],
    });
  }

  const detail = (record: MoveRecord | undefined) => {
    if (!record || selectedPly !== record.ply) return null;
    const mind = record.side === 'w' ? white : black;
    const reason = record.reason.trim();
    const sourceLabel = SOURCE_LABEL[record.source];
    const showReason = reason.length > 0 && reason.toLowerCase() !== sourceLabel.toLowerCase();
    return (
      <View style={styles.detail}>
        <View style={styles.detailHead}>
          <SideTag side={record.side} small />
          <Text style={styles.detailName} numberOfLines={1}>
            {mind.persona.name}
          </Text>
          <MoodTag mood={record.moodAfter} small />
        </View>
        {record.say.trim().length > 0 ? (
          <Text style={styles.detailSay}>“{record.say.trim()}”</Text>
        ) : null}
        {showReason ? <Text style={styles.detailReason}>Reason: {reason}</Text> : null}
        <Text style={styles.detailSource}>
          {sourceLabel} · {record.calls} {record.calls === 1 ? 'call' : 'calls'}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Game log</Text>
        </View>

        <Card>
          <Text style={styles.resultTitle} numberOfLines={2}>
            {logTitle(archive)}
          </Text>
          <Text style={styles.resultLine}>{archive.result ?? 'Still playing.'}</Text>
          <Text style={styles.resultMeta}>
            {archive.moves.length} {archive.moves.length === 1 ? 'move' : 'moves'} ·{' '}
            {archive.callCount === 1 ? '1 model call' : `${archive.callCount} model calls`}
          </Text>
        </Card>

        <View style={styles.buttonRow}>
          <Button label="Share as text" icon="share" variant="primary" onPress={() => void share()} style={styles.flex} />
          <Button label="Copy" icon="copy" onPress={() => void copy()} style={styles.flex} />
        </View>
        {note ? <Text style={styles.note}>{note}</Text> : null}

        <Card>
          <SectionTitle>Scoresheet</SectionTitle>
          {rows.map((row) => (
            <View key={row.number} style={styles.scoreGroup}>
              <View style={styles.scoreRow}>
                <Text style={styles.moveNumber}>{row.number}.</Text>
                {([row.white, row.black] as (MoveRecord | undefined)[]).map((record, index) => (
                  <View key={index} style={styles.scoreCellWrap}>
                    {record ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${row.number} ${
                          index === 0 ? 'White' : 'Black'
                        } ${record.san}`}
                        accessibilityState={{ selected: selectedPly === record.ply }}
                        onPress={() =>
                          setSelectedPly((current) => (current === record.ply ? null : record.ply))
                        }
                        style={[styles.san, selectedPly === record.ply && styles.sanActive]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[styles.sanText, selectedPly === record.ply && styles.sanActiveText]}
                        >
                          {record.san}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.sanEmpty}>—</Text>
                    )}
                  </View>
                ))}
              </View>
              {detail(row.white)}
              {detail(row.black)}
            </View>
          ))}
        </Card>

        {archive.postGame ? (
          <Card>
            <SectionTitle>After the game</SectionTitle>
            <View style={styles.postRow}>
              <Monogram avatar={white.avatar} name={white.persona.name} size={32} />
              <View style={styles.postBody}>
                <Text style={styles.postName} numberOfLines={1}>
                  {white.persona.name}
                </Text>
                <Text style={styles.postText}>{archive.postGame.w}</Text>
              </View>
            </View>
            <View style={styles.postRow}>
              <Monogram avatar={black.avatar} name={black.persona.name} size={32} />
              <View style={styles.postBody}>
                <Text style={styles.postName} numberOfLines={1}>
                  {black.persona.name}
                </Text>
                <Text style={styles.postText}>{archive.postGame.b}</Text>
              </View>
            </View>
          </Card>
        ) : null}

        <Hint>Tap any move to see its line, its reason and where the move came from.</Hint>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.huge },
    header: { marginTop: S.sm },
    title: { ...TYPE.display, color: colors.text },
    emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.xxl, gap: S.md },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: { ...TYPE.title, color: colors.text },
    emptyText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
    resultTitle: { ...TYPE.headline, color: colors.text },
    resultLine: { ...TYPE.body, color: colors.accent },
    resultMeta: { ...TYPE.caption, color: colors.textMuted },
    buttonRow: { flexDirection: 'row', gap: S.sm },
    flex: { flex: 1 },
    note: { ...TYPE.caption, color: colors.accent },
    scoreGroup: { gap: S.sm },
    scoreRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
    moveNumber: { ...TYPE.caption, color: colors.textFaint, width: 30 },
    scoreCellWrap: { flex: 1 },
    san: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: S.sm,
      borderRadius: R.sm,
      backgroundColor: colors.surfaceRaised,
    },
    sanActive: { backgroundColor: colors.accentSoft },
    sanText: { ...TYPE.bodyStrong, color: colors.text },
    sanActiveText: { color: colors.accent },
    sanEmpty: { ...TYPE.body, color: colors.textFaint, paddingVertical: 11, paddingHorizontal: S.sm },
    detail: {
      gap: 6,
      padding: S.md,
      borderRadius: R.md,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.line,
    },
    detailHead: { flexDirection: 'row', alignItems: 'center', gap: S.sm, flexWrap: 'wrap' },
    detailName: { ...TYPE.label, color: colors.text, flexShrink: 1 },
    detailSay: { ...TYPE.body, color: colors.text, fontStyle: 'italic' },
    detailReason: { ...TYPE.caption, color: colors.textMuted, lineHeight: 17 },
    detailSource: { ...TYPE.caption, color: colors.textFaint },
    postRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
    postBody: { flex: 1, gap: 2 },
    postName: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    postText: { ...TYPE.body, color: colors.text, fontSize: 14 },
  });
