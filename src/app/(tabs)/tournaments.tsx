import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import type { Tournament } from '../../types/tournament';
import { getTournaments, deleteTournament } from '../../state/tournaments';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Chip } from '../../ui/Controls';
import { Dialog } from '../../ui/Overlay';
import { Icon } from '../../ui/Icons';
import { desktopPageStyle, useDesktopLayout } from '../../design/layout';
import { ScrollArea } from '../../ui/Scrollbar';

const FORMAT_LABEL: Record<Tournament['format'], string> = {
  roundRobin: 'Round robin',
  knockout: 'Knockout',
};

const STATUS_LABEL: Record<Tournament['status'], string> = {
  running: 'Running',
  paused: 'Paused',
  over: 'Finished',
};

export default function TournamentsScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const [list, setList] = useState<Tournament[]>(() => getTournaments());
  const [pendingDelete, setPendingDelete] = useState<Tournament | null>(null);

  const refresh = useCallback(() => setList(getTournaments()), []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const championName = (tournament: Tournament): string | null => {
    if (!tournament.championId) return null;
    return tournament.players.find((player) => player.id === tournament.championId)?.name ?? null;
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollArea contentContainerStyle={[styles.content, wide && styles.desktopContent, wide && desktopPageStyle]}>
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <Text style={[styles.title, wide && styles.desktopTitle]}>Tournaments</Text>
            <Text style={styles.subtitle}>Host a cup for 3 to 8 minds. Watch every game or step through.</Text>
          </View>
          <Button
            label="New tournament"
            icon="plus"
            variant="primary"
            onPress={() => router.push('/tournament?id=new')}
            style={wide ? styles.newWide : undefined}
          />
        </View>

        {list.length === 0 ? (
          <Card>
            <Text style={styles.emptyTitle}>No tournaments yet</Text>
            <Text style={styles.emptyText}>
              Pick the minds, pick round robin or knockout, and the app runs every game. Every
              finished game changes Elo on the minds’ profiles.
            </Text>
          </Card>
        ) : (
          <View style={[styles.list, wide && styles.grid]}>
          {list.map((tournament) => {
            const done = tournament.games.filter((game) => game.status === 'over').length;
            const champion = championName(tournament);
            return (
              <Card key={tournament.id} hoverable={wide} style={[styles.card, wide && styles.gridCard]}>
                <View style={styles.cardHead}>
                  <View style={styles.trophy}>
                    <Icon name="trophy" size={22} color={colors.accent} />
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={styles.name} numberOfLines={1}>
                      {tournament.name}
                    </Text>
                    <Text style={styles.meta} numberOfLines={2}>
                      {FORMAT_LABEL[tournament.format]} · {tournament.players.length} minds · {done} of{' '}
                      {tournament.games.length} games done
                    </Text>
                  </View>
                  <View style={[styles.statusPill, tournament.status === 'over' && { borderColor: colors.success }]}>
                    <Text style={[styles.statusText, tournament.status === 'over' && { color: colors.success }]}>
                      {STATUS_LABEL[tournament.status]}
                    </Text>
                  </View>
                </View>
                {champion ? (
                  <Text style={styles.champion}>Champion: {champion}</Text>
                ) : (
                  <Text style={styles.meta}>Next: {tournament.currentGameId ? 'game in progress' : 'waiting for you'}</Text>
                )}
                <View style={styles.actions}>
                  <Chip
                    label={tournament.status === 'over' ? 'Open results' : 'Open tournament'}
                    active
                    small
                    onPress={() => router.push(`/tournament?id=${tournament.id}`)}
                  />
                  <Chip label="Delete" small onPress={() => setPendingDelete(tournament)} />
                </View>
              </Card>
            );
          })}
          </View>
        )}

        <Hint>
          Each game runs one at a time and is saved after every move. A tournament pauses when it
          reaches its call budget, so the model cost stays under control.
        </Hint>
      </ScrollArea>

      <Dialog
        visible={pendingDelete !== null}
        title="Delete this tournament?"
        onClose={() => setPendingDelete(null)}
      >
        <Text style={styles.dialogText}>
          This deletes {pendingDelete?.name ?? 'the tournament'} and its unfinished game. Finished
          games keep their Elo and history.
        </Text>
        <View style={styles.dialogButtons}>
          <Button
            label="Delete"
            variant="danger"
            onPress={() => {
              if (pendingDelete) deleteTournament(pendingDelete.id);
              setPendingDelete(null);
              refresh();
            }}
            style={styles.flex}
          />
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
    desktopContent: { paddingHorizontal: 28, paddingTop: S.xl, paddingBottom: S.giant, gap: S.lg },
    headerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: S.lg },
    header: { gap: 4, marginTop: S.sm, flex: 1 },
    newWide: { minWidth: 170 },
    title: { ...TYPE.display, color: colors.text },
    desktopTitle: { ...TYPE.title, fontSize: 34, lineHeight: 40, fontWeight: '900', letterSpacing: -0.9 },
    subtitle: { ...TYPE.body, color: colors.textMuted },
    emptyTitle: { ...TYPE.headline, color: colors.text },
    emptyText: { ...TYPE.body, color: colors.textMuted },
    card: { gap: S.sm },
    list: { gap: S.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: S.md },
    gridCard: { flexGrow: 1, flexBasis: '46%', minWidth: 280, maxWidth: '49%' },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    trophy: {
      width: 42,
      height: 42,
      borderRadius: R.md,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: { flex: 1, gap: 2 },
    name: { ...TYPE.bodyStrong, color: colors.text, fontSize: 16 },
    meta: { ...TYPE.caption, color: colors.textMuted, lineHeight: 16 },
    statusPill: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: R.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    statusText: { ...TYPE.caption, color: colors.textMuted, fontWeight: '700' },
    champion: { ...TYPE.label, color: colors.accent },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    dialogText: { ...TYPE.body, color: colors.textMuted },
    dialogButtons: { flexDirection: 'row', gap: S.sm, marginTop: S.xs },
    flex: { flex: 1 },
  });
