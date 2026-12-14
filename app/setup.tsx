import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { providerLabel } from '../src/providers';
import type { Bot, Difficulty, DifficultyId, Side } from '../src/types/bot';
import type { Archetype, Persona, Risk } from '../src/types/persona';
import { ARCHETYPES } from '../src/types/persona';
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_PRESETS,
  DEFAULT_CUSTOM_DIFFICULTY,
  difficultyFor,
} from '../src/logic/difficulty';
import { botForSide, getBotsState, updateBot } from '../src/state/bots';
import { useColors, useStyles } from '../src/state/theme';
import { AVATAR_FOR_ARCHETYPE } from '../src/presets/bots';
import { voiceForArchetype } from '../src/mock/voices';
import { Avatar, BUILTIN_AVATARS } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { RADIUS, SPACING, type Palette } from '../src/theme';

const PRESET_ORDER: DifficultyId[] = ['beginner', 'casual', 'club', 'expert', 'custom'];

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Stepper({
  label,
  value,
  text,
  onChange,
  min,
  max,
  step,
}: {
  label: string;
  value: number;
  text: string;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
}) {
  const styles = useStyles(makeStyles);
  const round = (next: number) => Number(next.toFixed(2));
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperButtons}>
        <Pressable
          onPress={() => onChange(round(Math.max(min, value - step)))}
          style={styles.stepperButton}
        >
          <Text style={styles.stepperButtonText}>−</Text>
        </Pressable>
        <Text style={styles.stepperValue}>{text}</Text>
        <Pressable
          onPress={() => onChange(round(Math.min(max, value + step)))}
          style={styles.stepperButton}
        >
          <Text style={styles.stepperButtonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function SetupScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [side, setSide] = useState<Side>('w');
  const [bots, setBots] = useState(() => getBotsState());
  const bot: Bot = botForSide(bots, side);

  const apply = (patch: Partial<Bot>) => {
    updateBot(side, patch);
    setBots(getBotsState());
  };

  const applyPersona = (patch: Partial<Persona>) => {
    apply({ persona: { ...bot.persona, ...patch } });
  };

  const setArchetype = (archetype: Archetype) => {
    apply({
      persona: { ...bot.persona, archetype },
      avatar: { kind: 'builtin', id: AVATAR_FOR_ARCHETYPE[archetype] ?? 'mask' },
      mockVoiceId: voiceForArchetype(archetype),
    });
  };

  const setDifficultyPreset = (preset: DifficultyId) => {
    const base = preset === 'custom' ? { ...DEFAULT_CUSTOM_DIFFICULTY } : difficultyFor(preset);
    apply({
      difficulty: { ...base, temperature: base.temperature, preset },
      temperature: base.temperature,
    });
  };

  const setDifficultyNumbers = (patch: Partial<Difficulty>) => {
    apply({ difficulty: { ...bot.difficulty, ...patch, preset: 'custom' } });
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      apply({ avatar: { kind: 'photo', id: 'photo', uri: result.assets[0].uri } });
    }
  };

  const custom = bot.difficulty.preset === 'custom';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.tabs}>
        {(['w', 'b'] as Side[]).map((tabSide) => {
          const active = tabSide === side;
          const tabBot = botForSide(bots, tabSide);
          return (
            <Pressable
              key={tabSide}
              onPress={() => setSide(tabSide)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Avatar avatar={tabBot.avatar} size={26} />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tabSide === 'w' ? 'White' : 'Black'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>NAME</Text>
        <TextInput
          value={bot.persona.name}
          onChangeText={(text) => applyPersona({ name: text.slice(0, 28) })}
          placeholder="Bot name"
          placeholderTextColor={colors.textDim}
          style={styles.input}
        />
        <TextInput
          value={bot.persona.tagline}
          onChangeText={(text) => applyPersona({ tagline: text.slice(0, 60) })}
          placeholder="One line about this bot"
          placeholderTextColor={colors.textDim}
          style={styles.input}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>FACE</Text>
        <View style={styles.avatarRow}>
          {BUILTIN_AVATARS.map((face) => {
            const active = bot.avatar.kind === 'builtin' && bot.avatar.id === face.id;
            return (
              <Pressable
                key={face.id}
                onPress={() => apply({ avatar: { kind: 'builtin', id: face.id } })}
                style={[styles.avatarOption, active && styles.avatarOptionActive]}
                accessibilityLabel={face.label}
              >
                <Avatar avatar={{ kind: 'builtin', id: face.id }} size={46} />
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => void pickPhoto()}
            style={[
              styles.avatarOption,
              bot.avatar.kind === 'photo' && styles.avatarOptionActive,
            ]}
          >
            {bot.avatar.kind === 'photo' ? (
              <Avatar avatar={bot.avatar} size={46} />
            ) : (
              <View style={styles.photoTile}>
                <Text style={styles.photoTileText}>Photo</Text>
              </View>
            )}
          </Pressable>
        </View>
        {bot.avatar.kind === 'photo' ? (
          <Button
            label="Use a drawn face instead"
            compact
            onPress={() => apply({ avatar: { kind: 'builtin', id: 'mask' } })}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>DIFFICULTY</Text>
        <View style={styles.chipWrap}>
          {PRESET_ORDER.map((preset) => (
            <Chip
              key={preset}
              label={DIFFICULTY_LABELS[preset]}
              active={bot.difficulty.preset === preset}
              onPress={() => setDifficultyPreset(preset)}
            />
          ))}
        </View>
        <Text style={styles.hint}>
          Hint level {bot.difficulty.hintLevel} of 3 · remembers {bot.difficulty.memoryPlies} plies ·
          blunder chance {Math.round(bot.difficulty.blunderChance * 100)}%
        </Text>
        {custom ? (
          <View style={styles.customBox}>
            <Stepper
              label="Hint level"
              value={bot.difficulty.hintLevel}
              text={`${bot.difficulty.hintLevel}`}
              min={0}
              max={3}
              step={1}
              onChange={(value) => setDifficultyNumbers({ hintLevel: value as 0 | 1 | 2 | 3 })}
            />
            <Stepper
              label="Blunder chance"
              value={bot.difficulty.blunderChance}
              text={`${Math.round(bot.difficulty.blunderChance * 100)}%`}
              min={0}
              max={0.6}
              step={0.02}
              onChange={(value) => setDifficultyNumbers({ blunderChance: value })}
            />
            <Stepper
              label="Memory (plies)"
              value={bot.difficulty.memoryPlies}
              text={`${bot.difficulty.memoryPlies}`}
              min={2}
              max={200}
              step={2}
              onChange={(value) => setDifficultyNumbers({ memoryPlies: value })}
            />
            <Stepper
              label="Temperature"
              value={bot.difficulty.temperature}
              text={bot.difficulty.temperature.toFixed(2)}
              min={0}
              max={1.2}
              step={0.05}
              onChange={(value) => setDifficultyNumbers({ temperature: value })}
            />
            <Stepper
              label="Discipline"
              value={bot.difficulty.discipline}
              text={bot.difficulty.discipline.toFixed(2)}
              min={0}
              max={1}
              step={0.1}
              onChange={(value) => setDifficultyNumbers({ discipline: value })}
            />
            <Stepper
              label="Chattiness"
              value={bot.difficulty.chattiness}
              text={bot.difficulty.chattiness.toFixed(2)}
              min={0}
              max={1}
              step={0.1}
              onChange={(value) => setDifficultyNumbers({ chattiness: value })}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PERSONALITY</Text>
        <View style={styles.chipWrap}>
          {ARCHETYPES.map((archetype) => (
            <Chip
              key={archetype}
              label={archetype}
              active={bot.persona.archetype === archetype}
              onPress={() => setArchetype(archetype)}
            />
          ))}
        </View>
        <Text style={styles.hint}>Risk appetite</Text>
        <View style={styles.chipWrap}>
          {([1, 2, 3, 4, 5] as Risk[]).map((risk) => (
            <Chip
              key={risk}
              label={`${risk}`}
              active={bot.persona.risk === risk}
              onPress={() => applyPersona({ risk })}
            />
          ))}
        </View>
        <TextInput
          value={bot.persona.voice}
          onChangeText={(text) => applyPersona({ voice: text.slice(0, 200) })}
          placeholder="How this bot talks: voice, mood, what it cares about"
          placeholderTextColor={colors.textDim}
          style={[styles.input, styles.textArea]}
          multiline
          numberOfLines={4}
        />
        <TextInput
          value={bot.persona.catchphrases.join(', ')}
          onChangeText={(text) =>
            applyPersona({
              catchphrases: text
                .split(',')
                .map((phrase) => phrase.trim())
                .filter((phrase) => phrase.length > 0)
                .slice(0, 3),
            })
          }
          placeholder="Catchphrases, separated by commas"
          placeholderTextColor={colors.textDim}
          style={styles.input}
        />
        <Text style={styles.note}>
          When this bot uses a real provider, the provider receives its name and this personality text.
          Right now both sides play offline.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>MODEL</Text>
        <View style={styles.placeholderRow}>
          <Text style={styles.placeholderLabel}>Provider</Text>
          <Text style={styles.placeholderValue}>{providerLabel(bot.provider)}</Text>
        </View>
        <View style={styles.placeholderRow}>
          <Text style={styles.placeholderLabel}>Model</Text>
          <Text style={styles.placeholderValue}>{bot.model.trim() || 'not set yet'}</Text>
        </View>
        {bot.provider === 'custom' ? (
          <View style={styles.placeholderRow}>
            <Text style={styles.placeholderLabel}>Base URL</Text>
            <Text style={styles.placeholderValue} numberOfLines={1}>
              {bot.baseUrl?.trim() || 'not set yet'}
            </Text>
          </View>
        ) : null}
        <Button
          label="Change provider and key in Integrations"
          compact
          onPress={() => router.push('/settings')}
        />
        <Text style={styles.note}>
          The provider, model and key for this side are set in Settings → Integrations. Both sides play
          offline on the Mock provider until you change it.
        </Text>
      </View>

      <Text style={styles.footnote}>
        The personality text is a layer on top of one fixed prompt. The prompt always asks for one legal
        move from the given list, so a wild character cannot break the game.
      </Text>
    </ScrollView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: SPACING.md, gap: SPACING.lg, paddingBottom: SPACING.xxl },
  tabs: { flexDirection: 'row', gap: SPACING.sm },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
  },
  tabActive: { borderColor: colors.gold, backgroundColor: colors.panelAlt },
  tabText: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: colors.text },
  section: { gap: 8 },
  sectionTitle: { color: colors.textDim, fontSize: 10, letterSpacing: 2, fontWeight: '700' },
  input: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 15,
  },
  textArea: { minHeight: 92, textAlignVertical: 'top' },
  avatarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  avatarOption: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarOptionActive: { borderColor: colors.gold },
  photoTile: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTileText: { color: colors.textDim, fontSize: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
  },
  chipActive: { borderColor: colors.gold, backgroundColor: `${colors.gold}22` },
  chipText: { color: colors.textMuted, fontSize: 12 },
  chipTextActive: { color: colors.goldSoft, fontWeight: '700' },
  hint: { color: colors.textDim, fontSize: 11 },
  customBox: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 8,
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepperLabel: { color: colors.textMuted, fontSize: 13 },
  stepperButtons: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonText: { color: colors.text, fontSize: 16, lineHeight: 18 },
  stepperValue: { color: colors.text, fontSize: 13, fontWeight: '600', minWidth: 44, textAlign: 'center' },
  note: { color: colors.textDim, fontSize: 11, lineHeight: 16 },
  placeholderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  placeholderLabel: { color: colors.textDim, fontSize: 13 },
  placeholderValue: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  footnote: { color: colors.textDim, fontSize: 11, lineHeight: 16 },
});
