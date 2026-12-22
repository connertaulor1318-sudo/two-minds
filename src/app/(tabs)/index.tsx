import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getPlayer } from '../../state/player';
import { useFocusEffect, useRouter } from 'expo-router';
import type { Bot, Side } from '../../types/bot';
import { HUMAN_ID, sideLabel } from '../../types/bot';
import { DIFFICULTY_LABELS } from '../../logic/difficulty';
import { formatDuration } from '../../logic/format';
import {
  getMinds,
  getTableBots,
  getTableSlots,
  setSlot,
  swapSlots,
} from '../../state/minds';
import { deletePausedGame, getPausedGames, subscribePaused, type PausedGame } from '../../state/paused';
import { deleteTournament } from '../../state/tournaments';
import { getArchive } from '../../state/lastGame';
import { getSettings, updateSettings } from '../../state/settings';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { desktopPageStyle, useDesktopLayout } from '../../design/layout';
import { ScrollArea } from '../../ui/Scrollbar';
import { Monogram } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Chip, Segmented, SideTag } from '../../ui/Controls';
import { Dialog, Sheet } from '../../ui/Overlay';
import { Icon } from '../../ui/Icons';
import { logTitle } from '../../logic/gameLog';

const SPEEDS = [
  { value: '1800', label: 'Slow' },
  { value: '900', label: 'Normal' },
  { value: '400', label: 'Fast' },
] as const;

function MindSlot({
  side,
  mind,
  onPress,
}: {
  side: Side;
  mind: Bot | null;
  onPress: () => void;
}) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Change the ${sideLabel(side)} mind`}
      style={({ pressed }) => [styles.slot, pressed && { opacity: 0.8 }]}
    >
      <SideTag side={side} small />
      {mind ? (
        <>
          <Monogram avatar={mind.avatar} name={mind.persona.name} size={60} />
          <Text style={styles.slotName} numberOfLines={1}>
            {mind.persona.name}
          </Text>
          <Text style={styles.slotMeta} numberOfLines={1}>
            Elo {mind.elo ?? 1200} · {DIFFICULTY_LABELS[mind.difficulty.preset]}
          </Text>
          <Text style={styles.slotMeta} numberOfLines={1}>
            risk {mind.persona.risk}
          </Text>
        </>
      ) : (
        <>
          <View style={styles.slotEmpty}>
            <Icon name="plus" size={22} color={colors.textFaint} />
          </View>
          <Text style={styles.slotName}>Pick a mind</Text>
          <Text style={styles.slotMeta}>Tap to choose</Text>
        </>
      )}
    </Pressable>
  );
}

export default function TableScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const [minds, setMinds] = useState<Bot[]>(() => getMinds());
  const [slots, setSlots] = useState(() => getTableSlots());
  const [archive, setArchive] = useState(() => getArchive());
  const [player, setPlayer] = useState(getPlayer);
  const [ongoing, setOngoing] = useState<PausedGame[]>(() => getPausedGames());
  const [speed, setSpeed] = useState(() => String(getSettings().speedMs));
  const [picker, setPicker] = useState<Side | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PausedGame | null>(null);

  const refresh = useCallback(() => {
    setMinds(getMinds());
    setSlots(getTableSlots());
    setArchive(getArchive());
    setPlayer(getPlayer());
    setOngoing(getPausedGames().map(game => ({ ...game,
      whiteName: game.whiteId === HUMAN_ID ? getPlayer().name : game.whiteName,
      blackName: game.blackId === HUMAN_ID ? getPlayer().name : game.blackName,
    })));
    setSpeed(String(getSettings().speedMs));
  }, []);

  const tableBots = getTableBots();
  const ready = Boolean(tableBots);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  useEffect(() => subscribePaused(refresh), [refresh]);

  // A fresh install, or a cleared library: ask for the two minds first.
  const needsOnboarding = !ready && ongoing.length === 0;
  useEffect(() => {
    if (needsOnboarding) router.replace('/onboarding');
  }, [needsOnboarding, router]);
  if (needsOnboarding) return <View style={styles.safe} />;

  const whiteMind = minds.find((mind) => mind.id === slots.white) ?? null;
  const blackMind = minds.find((mind) => mind.id === slots.black) ?? null;

  const otherSlotId = picker === 'w' ? slots.black : slots.white;
  const sameMindOnTable = slots.white !== null && slots.white === slots.black;

  const choose = (mind: Bot) => {
    if (!picker) return;
    // A mind cannot play against itself.
    if (mind.id === otherSlotId) return;
    if (!setSlot(picker, mind.id)) return;
    setPicker(null);
    refresh();
  };

  const resume = (game: PausedGame) => {
    if (game.kind === 'tournament' && game.tournamentId) {
      router.push(`/tournament?id=${game.tournamentId}`);
    } else if (game.kind === 'persona') {
      router.push(`/persona-game?id=${game.id}`);
    } else {
      router.push(`/game?id=${game.id}`);
    }
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'tournament' && pendingDelete.tournamentId) {
      deleteTournament(pendingDelete.tournamentId);
    } else {
      deletePausedGame(pendingDelete.id);
    }
    setPendingDelete(null);
    refresh();
  };

  const subtitle = (game: PausedGame): string => {
    const parts = [
      `${game.moves} ${game.moves === 1 ? 'move' : 'moves'}`,
      formatDuration(game.elapsedMs),
    ];
    if (game.tournamentName) parts.push(`Tournament: ${game.tournamentName}${game.round ? ` · Round ${game.round}` : ''}`);
    return parts.join(' · ');
  };

  const header = wide ? (
    <View style={styles.pageHeader}>
      <View style={styles.flex}>
        <Text style={styles.pageTitle}>Table</Text>
        <Text style={styles.subtitle}>Set the pairing, then watch two minds play.</Text>
      </View>
    </View>
  ) : (
    <View style={styles.header}>
      <Text style={styles.wordmark}>Two Minds</Text>
      <Text style={styles.subtitle}>Two minds. One board.</Text>
    </View>
  );

  const profile = (
    <Pressable accessibilityRole="button" accessibilityLabel={`Player profile: ${player.name}`}
      onPress={() => router.push(`/mind?id=${HUMAN_ID}`)}
      style={({ pressed }) => [styles.profileRow, wide && styles.profileCard, pressed && { opacity: 0.85 }]}>
      <View style={{ borderRadius: 28, borderWidth: 2, borderColor: player.profile.accent || colors.accent }}>
        <Monogram avatar={player.avatar} name={player.name} size={44} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.chestTitle} numberOfLines={1}>{player.name}</Text>
        <Text style={styles.chestText}>@{player.profile.handle || 'player'} · View profile</Text>
      </View>
    </Pressable>
  );

  const ongoingCard = ongoing.length > 0 ? (
    <Card hoverable={wide}>
      <SectionTitle style={styles.ongoingHeading}>Ongoing games</SectionTitle>
      {ongoing.map((game) => (
        <View key={game.id} style={styles.ongoingRow}>
          <View style={styles.ongoingBody}>
            <Text style={styles.ongoingTitle} numberOfLines={1}>
              {game.whiteName} vs {game.blackName}
            </Text>
            <Text style={styles.ongoingMeta} numberOfLines={2}>
              {subtitle(game)}
            </Text>
          </View>
          <View style={styles.ongoingButtons}>
            <Chip label="Resume" active small onPress={() => resume(game)} />
            <Chip label="Delete" small onPress={() => setPendingDelete(game)} />
          </View>
        </View>
      ))}
      <Hint>Tap Resume to continue exactly where the game stopped. Saved on this device.</Hint>
    </Card>
  ) : null;

  const tableCard = (
    <Card hoverable={wide}>
      <SectionTitle>On the table</SectionTitle>
      <View style={styles.slotRow}>
        <MindSlot side="w" mind={whiteMind} onPress={() => setPicker('w')} />
        <Text style={styles.vs}>vs</Text>
        <MindSlot side="b" mind={blackMind} onPress={() => setPicker('b')} />
      </View>
      {sameMindOnTable ? (
        <Hint>A mind cannot play against itself. Pick a different mind for one side.</Hint>
      ) : null}
      <View style={styles.heroActions}>
        <Button
          label="Swap sides"
          icon="swap"
          size="sm"
          variant="quiet"
          onPress={() => {
            swapSlots();
            refresh();
          }}
        />
        <Button
          label="Edit minds"
          icon="edit"
          size="sm"
          variant="quiet"
          onPress={() => router.push('/minds')}
        />
      </View>
    </Card>
  );

  const startRow = (
    <View style={styles.startRow}>
      <Button
        label="Two minds"
        icon="play"
        variant="primary"
        disabled={sameMindOnTable}
        onPress={() => router.push('/game')}
        style={styles.flex}
      />
      <Button
        label="Play a persona"
        icon="chat"
        onPress={() => router.push('/versus')}
        style={styles.flex}
      />
    </View>
  );

  const tournamentCard = (
    <Card hoverable={wide}>
      <View style={styles.tourCardHead}>
        <View style={styles.chestIcon}>
          <Icon name="trophy" size={22} color={colors.accent} />
        </View>
        <View style={styles.tourBody}>
          <Text style={styles.chestTitle}>Host a tournament</Text>
          <Text style={styles.chestText}>
            Round robin or knockout with 3 to 8 minds. Every game changes Elo.
          </Text>
        </View>
      </View>
      <Button
        label="Open Tournaments"
        icon="trophy"
        size="sm"
        onPress={() => router.push('/tournaments')}
      />
    </Card>
  );

  const speedCard = (
    <Card hoverable={wide}>
      <SectionTitle>Speed between moves</SectionTitle>
      <Segmented
        options={SPEEDS}
        value={speed as '1800' | '900' | '400'}
        onChange={(value) => {
          updateSettings({ speedMs: Number(value) });
          setSpeed(value);
        }}
      />
    </Card>
  );

  const lastCard = archive ? (
    <Card hoverable={wide}>
      <SectionTitle>Last game</SectionTitle>
      <Text style={styles.lastTitle} numberOfLines={1}>
        {logTitle(archive)}
      </Text>
      <Text style={styles.lastResult}>{archive.result ?? 'In progress'}</Text>
      <View style={styles.lastFoot}>
        <Text style={styles.lastMeta}>
          {archive.moves.length} {archive.moves.length === 1 ? 'move' : 'moves'}
        </Text>
        <Button
          label="Open log"
          icon="log"
          size="sm"
          variant="quiet"
          onPress={() => router.push('/log')}
        />
      </View>
    </Card>
  ) : (
    <Hint>
      Both minds play offline on the Mock provider until you add a key in Settings →
      White mind. No key is needed to watch a game.
    </Hint>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollArea contentContainerStyle={[styles.content, wide && styles.desktopContent, wide && desktopPageStyle]}>
        {header}

        {wide ? (
          <View style={styles.columns}>
            <View style={styles.column}>
              {profile}
              {tableCard}
              {startRow}
              {speedCard}
            </View>
            <View style={styles.column}>
              {ongoingCard}
              {tournamentCard}
              {lastCard}
            </View>
          </View>
        ) : (
          <>
            {profile}
            {ongoingCard}
            {tableCard}
            {startRow}
            {tournamentCard}
            {speedCard}
            {lastCard}
          </>
        )}
      </ScrollArea>

      <Sheet
        visible={picker !== null}
        title={picker === 'w' ? 'White mind' : 'Black mind'}
        onClose={() => setPicker(null)}
      >
        <Hint>A mind cannot play against itself. Pick a different mind for each side.</Hint>
        {minds.length === 0 ? (
          <Hint>No minds yet. Create one in the Minds tab.</Hint>
        ) : (
          minds.map((mind) => {
            const active = picker === 'w' ? slots.white === mind.id : slots.black === mind.id;
            const blocked = mind.id === otherSlotId;
            return (
              <Pressable
                key={mind.id}
                disabled={blocked}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: blocked }}
                accessibilityLabel={
                  blocked
                    ? `${mind.persona.name} is on the other side. A mind cannot play against itself.`
                    : `Choose ${mind.persona.name}`
                }
                onPress={() => choose(mind)}
                style={({ pressed }) => [
                  styles.pickRow,
                  active && styles.pickRowActive,
                  blocked && styles.pickRowBlocked,
                  pressed && !blocked && { opacity: 0.8 },
                ]}
              >
                <Monogram avatar={mind.avatar} name={mind.persona.name} size={40} />
                <View style={styles.pickBody}>
                  <Text style={styles.pickName} numberOfLines={1}>
                    {mind.persona.name}
                  </Text>
                  <Text style={styles.pickMeta} numberOfLines={1}>
                    {blocked
                      ? 'A mind cannot play against itself.'
                      : `Elo ${mind.elo ?? 1200} · ${DIFFICULTY_LABELS[mind.difficulty.preset]} · risk ${mind.persona.risk}`}
                  </Text>
                </View>
                {active ? <Icon name="check" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })
        )}
      </Sheet>

      <Dialog
        visible={pendingDelete !== null}
        title={pendingDelete?.kind === 'tournament' ? 'Delete this tournament?' : 'Delete this saved game?'}
        onClose={() => setPendingDelete(null)}
      >
        <Text style={styles.dialogText}>
          {pendingDelete?.kind === 'tournament'
            ? `This deletes ${pendingDelete.tournamentName ?? 'the tournament'} and its unfinished game. Finished games keep their Elo and record.`
            : `This deletes the saved game ${pendingDelete ? `${pendingDelete.whiteName} vs ${pendingDelete.blackName}` : ''}. It cannot be resumed after that.`}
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
    content: { padding: S.lg, gap: S.lg, paddingBottom: S.huge },
    desktopContent: { paddingHorizontal: 28, paddingTop: S.xl, paddingBottom: S.giant, gap: S.xl },
    columns: { flexDirection: 'row', alignItems: 'flex-start', gap: S.xl },
    column: { flex: 1, gap: S.lg, minWidth: 0 },
    header: { gap: 4, marginTop: S.sm },
    pageHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: S.lg },
    pageTitle: { ...TYPE.title, fontSize: 34, lineHeight: 40, color: colors.text, fontWeight: '900', letterSpacing: -0.9 },
    wordmark: { ...TYPE.display, color: colors.text },
    subtitle: { ...TYPE.body, color: colors.textMuted, marginTop: 2 },
    profileRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    profileCard: {
      padding: S.md,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      shadowColor: colors.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    ongoingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingVertical: S.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    ongoingHeading: { textTransform: 'none', letterSpacing: 0.4, fontSize: 12 },
    ongoingBody: { flex: 1, gap: 2 },
    ongoingTitle: { ...TYPE.bodyStrong, color: colors.text, fontSize: 14 },
    ongoingMeta: { ...TYPE.caption, color: colors.textMuted },
    ongoingButtons: { flexDirection: 'row', gap: 6 },
    slotRow: { flexDirection: 'row', alignItems: 'stretch', gap: S.sm },
    slot: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      paddingVertical: S.md,
      paddingHorizontal: S.sm,
      borderRadius: R.md,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.line,
    },
    slotEmpty: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slotName: { ...TYPE.bodyStrong, color: colors.text, fontSize: 14, marginTop: 2 },
    slotMeta: { ...TYPE.caption, color: colors.textMuted, fontSize: 11 },
    vs: { ...TYPE.caption, color: colors.textFaint, alignSelf: 'center', fontWeight: '800', letterSpacing: 1 },
    heroActions: { flexDirection: 'row', justifyContent: 'space-between', gap: S.sm },
    tourCardHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    chestIcon: {
      width: 42,
      height: 42,
      borderRadius: R.md,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tourBody: { flex: 1, gap: 2 },
    chestTitle: { ...TYPE.bodyStrong, color: colors.text },
    chestText: { ...TYPE.caption, color: colors.textMuted, lineHeight: 16 },
    lastTitle: { ...TYPE.headline, color: colors.text },
    lastResult: { ...TYPE.body, color: colors.accent },
    lastFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    lastMeta: { ...TYPE.caption, color: colors.textMuted },
    pickRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      padding: S.md,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
    },
    pickRowActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    pickRowBlocked: { opacity: 0.45 },
    pickBody: { flex: 1, gap: 2 },
    pickName: { ...TYPE.bodyStrong, color: colors.text },
    pickMeta: { ...TYPE.caption, color: colors.textMuted },
    dialogText: { ...TYPE.body, color: colors.textMuted },
    dialogButtons: { flexDirection: 'row', gap: S.sm, marginTop: S.xs },
    startRow: { flexDirection: 'row', gap: S.sm },
    flex: { flex: 1 },
  });
