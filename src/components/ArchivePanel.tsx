import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Bot } from '../types/bot';
import { START_ELO } from '../logic/elo';
import { formatShortDate } from '../logic/format';
import {
  burnMind,
  getArchivedMinds,
  restoreMind,
  subscribeArchived,
} from '../state/archived';
import { historyForMind } from '../state/history';
import { useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { BurnableCard } from '../ui/BurnableCard';
import { BurnDialog } from './BurnDialog';

/** The Archive tab inside Settings. A dusty shelf of retired minds. */
export function ArchivePanel() {
  const styles = useStyles(makeStyles);
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [list, setList] = useState<Bot[]>(() => getArchivedMinds());
  const [pendingBurn, setPendingBurn] = useState<Bot | null>(null);
  const [burningId, setBurningId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(() => setList(getArchivedMinds()), []);

  useEffect(() => subscribeArchived(refresh), [refresh]);

  const bannerWidth = Math.max(160, width - S.lg * 2 - S.lg * 2 - 6);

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

  const restore = (mind: Bot) => {
    restoreMind(mind.id);
    refresh();
    setNote(`${mind.persona.name} is back in Minds.`);
  };

  return (
    <View style={styles.root}>
      <View style={styles.vaultHead}>
        <View style={styles.shelfBar} />
        <Text style={styles.vaultKicker}>Archive</Text>
        <Text style={styles.vaultTitle}>The Archive</Text>
        <Text style={styles.vaultSub}>
          A quiet shelf for minds you have retired. Restore one any time, or burn it for good.
        </Text>
        <View style={styles.shelfBar} />
      </View>

      {note ? <Text style={styles.note}>{note}</Text> : null}

      {list.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyGlyph}>
            <View style={styles.emptyShelf} />
            <View style={[styles.emptyShelf, styles.emptyShelfShort]} />
            <View style={styles.emptyShelf} />
          </View>
          <Text style={styles.emptyTitle}>The shelves are empty</Text>
          <Text style={styles.emptyText}>
            Minds you archive will rest here. You can restore them at any time.
          </Text>
        </View>
      ) : (
        list.map((mind) => {
          const lastPlayed = historyForMind(mind.id)[0]?.at ?? 0;
          const title = mind.profile.title || mind.persona.tagline || 'No title';
          return (
            <BurnableCard
              key={mind.id}
              burning={burningId === mind.id}
              onFinished={() => burnNow(mind.id, mind.persona.name)}
              style={styles.archiveCard}
            >
              <View style={styles.bannerWrap}>
                <Banner style={mind.profile.banner} width={bannerWidth} height={64} />
              </View>
              <View style={styles.cardHead}>
                <Monogram avatar={mind.avatar} name={mind.persona.name} size={42} />
                <View style={styles.cardBody}>
                  <Text style={styles.cardName} numberOfLines={1}>
                    {mind.persona.name}
                  </Text>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    Elo {mind.elo ?? START_ELO} · Last played {lastPlayed ? formatShortDate(lastPlayed) : 'never'}
                  </Text>
                </View>
              </View>
              <View style={styles.cardActions}>
                <Button
                  label="Restore"
                  size="sm"
                  onPress={() => restore(mind)}
                  style={styles.action}
                  accessibilityLabel={`Restore ${mind.persona.name}`}
                />
                <Button
                  label="Burn"
                  size="sm"
                  variant="danger"
                  onPress={() => setPendingBurn(mind)}
                  style={styles.action}
                  accessibilityLabel={`Burn ${mind.persona.name}`}
                />
              </View>
            </BurnableCard>
          );
        })
      )}

      <Text style={styles.footHint}>
        Archived minds stay off the table, the new game picker and tournament setup. Their data
        stays on this phone while archived.
      </Text>

      <BurnDialog mind={pendingBurn} onCancel={() => setPendingBurn(null)} onConfirm={confirmBurn} />
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { gap: S.md },
    vaultHead: {
      backgroundColor: colors.archivePaper,
      borderColor: colors.archiveEdge,
      borderWidth: 1,
      borderRadius: R.lg,
      paddingHorizontal: S.lg,
      paddingVertical: S.md,
      gap: 4,
    },
    shelfBar: {
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.archiveShelf,
      marginVertical: 3,
    },
    vaultKicker: {
      ...TYPE.overline,
      color: colors.archiveInkMuted,
      textTransform: 'uppercase',
      fontSize: 10,
    },
    vaultTitle: { ...TYPE.title, color: colors.archiveInk },
    vaultSub: { ...TYPE.caption, color: colors.archiveInkMuted, lineHeight: 17 },
    note: {
      ...TYPE.caption,
      color: colors.archiveInk,
      backgroundColor: colors.archivePaperRaised,
      borderColor: colors.archiveEdge,
      borderWidth: 1,
      borderRadius: R.pill,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      alignSelf: 'flex-start',
      overflow: 'hidden',
      fontWeight: '700',
    },
    archiveCard: {
      backgroundColor: colors.archivePaper,
      borderColor: colors.archiveEdge,
      borderLeftWidth: 4,
      borderLeftColor: colors.archiveShelf,
      padding: S.md,
    },
    bannerWrap: {
      borderRadius: R.sm,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.archiveEdge,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    cardBody: { flex: 1, gap: 2 },
    cardName: { ...TYPE.headline, color: colors.archiveInk, fontSize: 17 },
    cardTitle: { ...TYPE.caption, color: colors.archiveInkMuted, fontStyle: 'italic' },
    cardMeta: { ...TYPE.caption, color: colors.archiveInkMuted, fontSize: 11 },
    cardActions: { flexDirection: 'row', gap: S.sm },
    action: { flex: 1 },
    emptyCard: {
      backgroundColor: colors.archivePaper,
      borderColor: colors.archiveEdge,
      borderWidth: 1,
      borderRadius: R.lg,
      padding: S.xl,
      gap: S.sm,
      alignItems: 'center',
    },
    emptyGlyph: { width: 96, gap: 5, marginBottom: S.xs },
    emptyShelf: { height: 3, borderRadius: 2, backgroundColor: colors.archiveShelf },
    emptyShelfShort: { width: '68%', alignSelf: 'flex-start' },
    emptyTitle: { ...TYPE.headline, color: colors.archiveInk },
    emptyText: { ...TYPE.body, color: colors.archiveInkMuted, textAlign: 'center', fontSize: 14 },
    footHint: { ...TYPE.caption, color: colors.textFaint, lineHeight: 17 },
  });
