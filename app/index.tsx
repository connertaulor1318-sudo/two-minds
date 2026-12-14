import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import type { Bot, Side } from '../src/types/bot';
import { sideLabel } from '../src/types/bot';
import { DIFFICULTY_LABELS } from '../src/logic/difficulty';
import { getBotsState, updateBot } from '../src/state/bots';
import { getPresets, presetAsBot, type SavedPreset } from '../src/state/presets';
import { useStyles } from '../src/state/theme';
import { Avatar } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { COLORS, RADIUS, SPACING, type Palette } from '../src/theme';

function BotCard({ bot }: { bot: Bot }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Avatar avatar={bot.avatar} size={62} />
      <Text style={styles.cardName} numberOfLines={1}>
        {bot.persona.name}
      </Text>
      <Text style={styles.cardTagline} numberOfLines={2}>
        {bot.persona.tagline}
      </Text>
      <Text style={styles.cardMeta}>
        {sideLabel(bot.side)} · {DIFFICULTY_LABELS[bot.difficulty.preset]}
      </Text>
      <Text style={styles.cardRecord}>
        {bot.record.wins}W · {bot.record.games} games
      </Text>
    </View>
  );
}

export default function LobbyScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [bots, setBots] = useState(() => getBotsState());
  const [presets, setPresets] = useState<SavedPreset[]>(() => getPresets());
  const [warningOpen, setWarningOpen] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setBots(getBotsState());
      setPresets(getPresets());
    }, []),
  );

  const loadPreset = (preset: SavedPreset, side: Side) => {
    updateBot(side, { ...presetAsBot(preset, side) });
    setBots(getBotsState());
    setNote(`${preset.name} now plays ${sideLabel(side)}.`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Two Minds</Text>
          <Text style={styles.subtitle}>Two bots. One board. Bad attitudes.</Text>
        </View>

        <View style={styles.cards}>
          <BotCard bot={bots.white} />
          <BotCard bot={bots.black} />
        </View>

        <Button label="Start game" variant="primary" onPress={() => router.push('/game')} />
        <Button label="Bot setup" onPress={() => router.push('/setup')} />
        <Button label="Personality chest" onPress={() => router.push('/chest')} />
        <Button label="Saved bots" onPress={() => router.push('/presets')} />
        <Button label="Game log" onPress={() => router.push('/log')} />
        <Button label="Settings" onPress={() => router.push('/settings')} />

        <View style={styles.pickCard}>
          <Text style={styles.sectionTitle}>PICK TWO FOR A GAME</Text>
          {presets.length === 0 ? (
            <Text style={styles.note}>
              No saved bots yet. Save one in Saved bots, then tap it here to give it White or Black.
            </Text>
          ) : (
            <>
              {(['w', 'b'] as Side[]).map((side) => (
                <View key={side} style={styles.pickRow}>
                  <Text style={styles.pickSide}>{sideLabel(side)}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickChips}>
                    {presets.map((preset) => {
                      const active = bots[side === 'w' ? 'white' : 'black'].persona.name === preset.bot.persona.name;
                      return (
                        <Text
                          key={`${side}-${preset.id}`}
                          onPress={() => loadPreset(preset, side)}
                          style={[styles.pickChip, active && styles.pickChipActive]}
                          numberOfLines={1}
                        >
                          {preset.name}
                        </Text>
                      );
                    })}
                  </ScrollView>
                </View>
              ))}
              {note ? <Text style={styles.loaded}>{note}</Text> : null}
            </>
          )}
        </View>

        {warningOpen ? (
          <View style={styles.warning}>
            <Text style={styles.warningTitle}>Before you start</Text>
            <Text style={styles.warningText}>
              These bots talk in character. They can be rude or silly. You choose the keys and you pay
              the provider, so set a cost cap in Settings or watch the call counter on the game screen.
            </Text>
            <Button label="Got it" variant="quiet" compact onPress={() => setWarningOpen(false)} />
          </View>
        ) : null}

        <Text style={styles.footnote}>
          Both bots play offline with the Mock provider until you add a key. No key needed to watch a
          game.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
    header: { gap: 4, marginBottom: SPACING.sm },
    title: { color: colors.gold, fontSize: 34, fontWeight: '800', letterSpacing: 0.5 },
    subtitle: { color: colors.textMuted, fontSize: 14 },
    cards: { flexDirection: 'row', gap: SPACING.md, marginBottom: SPACING.sm },
    card: {
      flex: 1,
      backgroundColor: colors.panel,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: SPACING.md,
      alignItems: 'center',
      gap: 6,
    },
    cardName: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 4 },
    cardTagline: { color: colors.textMuted, fontSize: 11, textAlign: 'center', minHeight: 28 },
    cardMeta: { color: colors.goldSoft, fontSize: 11, fontWeight: '600' },
    cardRecord: { color: colors.textDim, fontSize: 11 },
    pickCard: {
      backgroundColor: colors.panel,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.line,
      padding: SPACING.md,
      gap: 8,
    },
    sectionTitle: { color: colors.textDim, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
    note: { color: colors.textDim, fontSize: 12, lineHeight: 17 },
    pickRow: { gap: 6 },
    pickSide: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
    pickChips: { gap: 6, paddingRight: 8 },
    pickChip: {
      color: colors.textMuted,
      fontSize: 12,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.bgSoft,
      overflow: 'hidden',
      maxWidth: 180,
    },
    pickChipActive: {
      color: COLORS.black,
      backgroundColor: colors.gold,
      borderColor: colors.gold,
      fontWeight: '700',
    },
    loaded: { color: colors.good, fontSize: 12 },
    warning: {
      marginTop: SPACING.md,
      backgroundColor: colors.panel,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.gold,
      padding: SPACING.md,
      gap: 8,
    },
    warningTitle: { color: colors.gold, fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },
    warningText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
    footnote: { color: colors.textDim, fontSize: 12, textAlign: 'center', marginTop: SPACING.md },
  });
