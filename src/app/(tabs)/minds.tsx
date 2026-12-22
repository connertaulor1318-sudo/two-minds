import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import type { Bot } from '../../types/bot';
import { DIFFICULTY_LABELS } from '../../logic/difficulty';
import {
  duplicateMind,
  getMinds,
  getTableSlots,
  setSlot,
} from '../../state/minds';
import { archiveMind, burnMind } from '../../state/archived';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Monogram } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { BurnableCard } from '../../ui/BurnableCard';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Chip } from '../../ui/Controls';
import { Icon } from '../../ui/Icons';
import { BurnDialog } from '../../components/BurnDialog';
import { desktopPageStyle, useDesktopLayout } from '../../design/layout';
import { ScrollArea } from '../../ui/Scrollbar';
import { showToast } from '../../state/toast';

export default function MindsScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const reduce = useReducedMotion();
  const [minds, setMinds] = useState<Bot[]>(() => getMinds());
  const [slots, setSlots] = useState(() => getTableSlots());
  const [pendingBurn, setPendingBurn] = useState<Bot | null>(null);
  const [burningId, setBurningId] = useState<string | null>(null);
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
    const message = `${mind.persona.name} now plays ${side === 'w' ? 'White' : 'Black'}.`;
    setNote(message);
    showToast(message, 'success', 2200);
  };

  const archive = (mind: Bot) => {
    archiveMind(mind.id);
    refresh();
    setNote('Moved to Archive');
  };

  const burnNow = (id: string, name: string) => {
    burnMind(id);
    setBurningId(null);
    refresh();
    setNote(`${name} is gone for good.`);
  };

  const confirmBurn = () => {
    if (!pendingBurn) return;
    const { id, persona } = pendingBurn;
    setPendingBurn(null);
    setNote(null);
    if (reduce) {
      burnNow(id, persona.name);
      return;
    }
    setBurningId(id);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollArea contentContainerStyle={[styles.content, wide && styles.desktopContent, wide && desktopPageStyle]}>
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <Text style={[styles.title, wide && styles.desktopTitle]}>Minds</Text>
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
            style={wide ? styles.newMindWide : undefined}
          />
        </View>

        {note && !wide ? <Text style={styles.note}>{note}</Text> : null}

        <View style={[styles.topCards, wide && styles.topCardsWide]}>
          <Card hoverable={wide} style={wide ? styles.topCardWide : undefined}>
            <SectionTitle>On the table</SectionTitle>
            <Text style={styles.tableLine}>
              White: <Text style={styles.tableName}>{whiteName ?? 'not set'}</Text>
            </Text>
            <Text style={styles.tableLine}>
              Black: <Text style={styles.tableName}>{blackName ?? 'not set'}</Text>
            </Text>
          </Card>

          <Pressable
            onPress={() => router.push('/chest')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.chestCard, wide && styles.chestCardWide, pressed && { opacity: 0.85, transform: [{ translateY: 1 }] }]}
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
        </View>

        {minds.length === 0 ? (
          <Card hoverable={wide}>
            <Text style={styles.emptyTitle}>No minds yet</Text>
            <Text style={styles.emptyText}>
              Create the White mind and the Black mind. Give each one a name, a voice and a
              difficulty. They are yours to change at any time.
            </Text>
          </Card>
        ) : (
          <View style={[styles.list, wide && styles.grid]}>
          {minds.map((mind) => {
            const onWhite = slots.white === mind.id;
            const onBlack = slots.black === mind.id;
            const record = mind.record;
            return (
              <BurnableCard
                key={mind.id}
                burning={burningId === mind.id}
                onFinished={() => burnNow(mind.id, mind.persona.name)}
                style={[styles.mindCard, wide && styles.gridCard]}
              >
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
                  <Chip label="Archive" small onPress={() => archive(mind)} />
                  <Chip label="Burn" small onPress={() => setPendingBurn(mind)} />
                </View>
              </BurnableCard>
            );
          })}
          </View>
        )}

        <Hint>
          A mind is saved on this device only. Keys stay in the system secure storage. Archived
          minds wait in Settings → Archive.
        </Hint>
      </ScrollArea>

      <BurnDialog mind={pendingBurn} onCancel={() => setPendingBurn(null)} onConfirm={confirmBurn} />
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.huge },
    desktopContent: { paddingHorizontal: 28, paddingTop: S.xl, paddingBottom: S.giant, gap: S.lg },
    headerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: S.lg },
    header: { gap: 4, marginTop: S.sm, flex: 1 },
    newMindWide: { minWidth: 150 },
    title: { ...TYPE.display, color: colors.text },
    desktopTitle: { ...TYPE.title, fontSize: 34, lineHeight: 40, fontWeight: '900', letterSpacing: -0.9 },
    topCards: { gap: S.md },
    topCardsWide: { flexDirection: 'row', alignItems: 'stretch', gap: S.lg },
    topCardWide: { flex: 1, minWidth: 260 },
    chestCardWide: { flex: 1, minWidth: 260 },
    subtitle: { ...TYPE.body, color: colors.textMuted },
    note: {
      ...TYPE.caption,
      color: colors.accent,
      backgroundColor: colors.accentSoft,
      borderRadius: R.pill,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      alignSelf: 'flex-start',
      overflow: 'hidden',
      fontWeight: '700',
    },
    tableLine: { ...TYPE.body, color: colors.textMuted },
    tableName: { color: colors.text, fontWeight: '600' },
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
    list: { gap: S.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: S.md },
    gridCard: { flexGrow: 1, flexBasis: '46%', minWidth: 280, maxWidth: '49%' },
  });
