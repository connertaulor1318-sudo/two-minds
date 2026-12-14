import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { Side } from '../src/types/bot';
import { sideLabel } from '../src/types/bot';
import { botForSide, getBotsState, updateBot } from '../src/state/bots';
import {
  deletePreset,
  getPresets,
  presetAsBot,
  savePreset,
  type SavedPreset,
} from '../src/state/presets';
import { useColors, useStyles } from '../src/state/theme';
import { Avatar } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { RADIUS, SPACING, type Palette } from '../src/theme';

export default function PresetsScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const [presets, setPresets] = useState<SavedPreset[]>(() => getPresets());
  const [bots, setBots] = useState(() => getBotsState());
  const [name, setName] = useState('');
  const [note, setNote] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setPresets(getPresets());
      setBots(getBotsState());
    }, []),
  );

  const save = (side: Side) => {
    const bot = botForSide(bots, side);
    const preset = savePreset(bot, name.trim() || bot.persona.name);
    setPresets(getPresets());
    setName('');
    setNote(`${preset.name} is saved as a preset.`);
  };

  const load = (preset: SavedPreset, side: Side) => {
    updateBot(side, { ...presetAsBot(preset, side) });
    setBots(getBotsState());
    setNote(`${preset.name} now plays ${sideLabel(side)}.`);
  };

  const remove = (preset: SavedPreset) => {
    deletePreset(preset.id);
    setPresets(getPresets());
    setNote(`${preset.name} is deleted.`);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>
        A preset is a saved bot: its face, its difficulty and its whole personality. Load one into
        White or Black at any time, or pick two before a game in the lobby.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>SAVE A BOT</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={`Name for this preset, e.g. ${bots.white.persona.name}`}
          placeholderTextColor={colors.textDim}
          style={styles.input}
          maxLength={40}
        />
        <View style={styles.row}>
          <Button label="Save White" compact variant="primary" style={styles.flex} onPress={() => save('w')} />
          <Button label="Save Black" compact style={styles.flex} onPress={() => save('b')} />
        </View>
        <Text style={styles.hint}>
          White: {bots.white.persona.name} · Black: {bots.black.persona.name}
        </Text>
      </View>

      {note ? <Text style={styles.note}>{note}</Text> : null}

      <Text style={styles.sectionTitle}>SAVED BOTS ({presets.length})</Text>

      {presets.length === 0 ? (
        <Text style={styles.empty}>
          No saved bots yet. Set up a bot, then save it here to use it again in any game.
        </Text>
      ) : (
        presets.map((preset) => (
          <View key={preset.id} style={styles.presetCard}>
            <View style={styles.presetHead}>
              <Avatar avatar={preset.bot.avatar} size={42} />
              <View style={styles.flex}>
                <Text style={styles.presetName} numberOfLines={1}>
                  {preset.name}
                </Text>
                <Text style={styles.presetMeta} numberOfLines={1}>
                  {preset.bot.persona.name} · {preset.bot.persona.archetype} · risk {preset.bot.persona.risk}
                </Text>
              </View>
              <Button label="Delete" compact variant="quiet" onPress={() => remove(preset)} />
            </View>
            <View style={styles.row}>
              <Button label="Play as White" compact style={styles.flex} onPress={() => load(preset, 'w')} />
              <Button label="Play as Black" compact style={styles.flex} onPress={() => load(preset, 'b')} />
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xxl },
    intro: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
    card: {
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: 8,
    },
    cardTitle: { color: colors.gold, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
    input: {
      backgroundColor: colors.bgSoft,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.md,
      paddingHorizontal: 10,
      paddingVertical: 9,
      color: colors.text,
      fontSize: 14,
    },
    row: { flexDirection: 'row', gap: SPACING.sm },
    flex: { flex: 1 },
    hint: { color: colors.textDim, fontSize: 11 },
    note: { color: colors.good, fontSize: 12 },
    sectionTitle: { color: colors.textDim, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
    empty: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
    presetCard: {
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: 10,
    },
    presetHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    presetName: { color: colors.text, fontSize: 15, fontWeight: '700' },
    presetMeta: { color: colors.textMuted, fontSize: 11 },
  });
