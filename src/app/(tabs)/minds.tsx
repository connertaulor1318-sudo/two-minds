import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import type { Bot } from '../../types/bot';
import { DIFFICULTY_LABELS } from '../../logic/difficulty';
import {
  deleteMind,
  duplicateMind,
  getMinds,
  getTableSlots,
  setSlot,
} from '../../state/minds';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Monogram } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Chip } from '../../ui/Controls';
import { Dialog } from '../../ui/Overlay';
import { Icon } from '../../ui/Icons';

export default function MindsScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const [minds, setMinds] = useState<Bot[]>(() => getMinds());
  const [slots, setSlots] = useState(() => getTableSlots());
  const [pendingDelete, setPendingDelete] = useState<Bot | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setMinds(getMinds());
    setSlots(getTableSlots());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const nameOf = (id: string | null) => minds.find((mind) => mind.id === id)?.persona.name ?? null;
  const whiteName = nameOf(slots.white);
  const blackName = nameOf(slots.black);

  const putOn = (side: 'w' | 'b', mind: Bot) => {
    setSlot(side, mind.id);
    refresh();
    setNote(`${mind.persona.name} now plays ${side === 'w' ? 'White' : 'Black'}.`);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const name = pendingDelete.persona.name;
    deleteMind(pendingDelete.id);
    setPendingDelete(null);
    refresh();
    setNote(`${name} is deleted.`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Minds</Text>
          <Text style={styles.subtitle}>
            {minds.length === 0
              ? 'Your players. You make each one.'
              : `${minds.length} ${minds.length === 1 ? 'mind' : 'minds'} in your library`}
          </Text>
        </View>

        <Button
          label="New mind"
          icon="plus"
          variant="primary"
          onPress={() => router.push('/editor?id=new')}
        />

        <Card>
          <SectionTitle>On the table</SectionTitle>
          <Text style={styles.tableLine}>
            White: <Text style={styles.tableName}>{whiteName ?? 'not set'}</Text>
          </Text>
          <Text style={styles.tableLine}>
            Black: <Text style={styles.tableName}>{blackName ?? 'not set'}</Text>
          </Text>
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </Card>

        <Pressable
          onPress={() => router.push('/chest')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.chestCard, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.chestIcon}>
            <Icon name="chest" size={24} color={colors.accent} />
          </View>
          <View style={styles.chestBody}>
            <Text style={styles.chestTitle}>The Chest</Text>
            <Text style={styles.chestText}>Make a mind with AI help, then paste the sheet back.</Text>
          </View>
          <Icon name="chevron" size={20} color={colors.textFaint} />
        </Pressable>

        {minds.length === 0 ? (
          <Card>
            <Text style={styles.emptyTitle}>No minds yet</Text>
            <Text style={styles.emptyText}>
              Create the White mind and the Black mind. Give each one a name, a voice and a
              difficulty. They are yours to change at any time.
            </Text>
          </Card>
        ) : (
          minds.map((mind) => {
            const onWhite = slots.white === mind.id;
            const onBlack = slots.black === mind.id;
            const record = mind.record;
            return (
              <Card key={mind.id} style={styles.mindCard}>
                <View style={styles.mindHead}>
                  <Pressable
                    onPress={() => router.push(`/mind?id=${mind.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open the profile of ${mind.persona.name}`}
                    hitSlop={6}
                  >
                    <Monogram avatar={mind.avatar} name={mind.persona.name} size={46} />
                  </Pressable>
                  <View style={styles.mindBody}>
                    <Text style={styles.mindName} numberOfLines={1} onPress={() => router.push(`/mind?id=${mind.id}`)}>
                      {mind.persona.name}
                    </Text>
                    <Text style={styles.mindTagline} numberOfLines={1}>
                      {mind.profile.title || mind.persona.tagline || 'No tagline yet.'}
                    </Text>
                    <Text style={styles.mindMeta} numberOfLines={1}>
                      Elo {mind.elo ?? 1200} · {DIFFICULTY_LABELS[mind.difficulty.preset]} ·{' '}
                      {record.wins}W {record.draws}D {record.losses}L
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => router.push(`/editor?id=${mind.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${mind.persona.name}`}
                    hitSlop={8}
                    style={styles.editButton}
                  >
                    <Icon name="edit" size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
                <View style={styles.mindActions}>
                  <Chip label="Profile" onPress={() => router.push(`/mind?id=${mind.id}`)} small />
                  <Chip label="White" active={onWhite} onPress={() => putOn('w', mind)} small />
                  <Chip label="Black" active={onBlack} onPress={() => putOn('b', mind)} small />
                  <Chip
                    label="Copy"
                    small
                    onPress={() => {
                      const copy = duplicateMind(mind.id);
                      refresh();
                      if (copy) setNote(`${copy.persona.name} is saved.`);
                    }}
                  />
                  <Chip label="Delete" small onPress={() => setPendingDelete(mind)} />
                </View>
              </Card>
            );
          })
        )}

        <Hint>
          A mind is saved on this device only. Keys stay in the system secure storage.
        </Hint>
      </ScrollView>

      <Dialog visible={pendingDelete !== null} title="Delete this mind?" onClose={() => setPendingDelete(null)}>
        <Text style={styles.dialogText}>
          {pendingDelete?.persona.name ?? 'This mind'} will be removed from your library. If it is
          on the table, that slot will be empty.
        </Text>
        <View style={styles.dialogButtons}>
          <Button label="Delete" variant="danger" onPress={confirmDelete} style={styles.flex} />
          <Button label="Keep it" onPress={() => setPendingDelete(null)} style={styles.flex} />
        </View>
      </Dialog>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.huge },
    header: { gap: 4, marginTop: S.sm },
    title: { ...TYPE.display, color: colors.text },
    subtitle: { ...TYPE.body, color: colors.textMuted },
    tableLine: { ...TYPE.body, color: colors.textMuted },
    tableName: { color: colors.text, fontWeight: '600' },
    note: { ...TYPE.caption, color: colors.accent },
    chestCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      padding: S.lg,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    chestIcon: {
      width: 46,
      height: 46,
      borderRadius: R.md,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chestBody: { flex: 1, gap: 2 },
    chestTitle: { ...TYPE.bodyStrong, color: colors.text },
    chestText: { ...TYPE.caption, color: colors.textMuted, lineHeight: 16 },
    emptyTitle: { ...TYPE.headline, color: colors.text },
    emptyText: { ...TYPE.body, color: colors.textMuted },
    mindCard: { padding: S.lg, gap: S.md },
    mindHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    mindBody: { flex: 1, gap: 2 },
    mindName: { ...TYPE.headline, color: colors.text, fontSize: 17 },
    mindTagline: { ...TYPE.caption, color: colors.textMuted, fontSize: 12 },
    mindMeta: { ...TYPE.caption, color: colors.textFaint, fontSize: 11 },
    editButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceRaised,
    },
    mindActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    dialogText: { ...TYPE.body, color: colors.textMuted },
    dialogButtons: { flexDirection: 'row', gap: S.sm, marginTop: S.xs },
    flex: { flex: 1 },
  });
