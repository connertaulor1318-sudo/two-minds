import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import type { Bot, Difficulty, DifficultyId, MonogramColor } from '../types/bot';
import { MONOGRAM_COLORS } from '../types/bot';
import { PERSONA_LIMITS, type Persona, type Risk } from '../types/persona';
import {
  DEFAULT_CUSTOM_DIFFICULTY,
  DIFFICULTY_LABELS,
  difficultyFor,
} from '../logic/difficulty';
import { createMind, getMind, getMinds, newMindId, upsertMind } from '../state/minds';
import { useColors, useStyles } from '../state/theme';
import { MONOGRAM_FILL, R, S, TYPE, type Palette } from '../design/tokens';
import { ProviderFields } from '../components/ProviderFields';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, Segmented, Stepper } from '../ui/Controls';
import { Icon } from '../ui/Icons';
import { TextField } from '../ui/TextField';

type Tab = 'identity' | 'play' | 'voice' | 'model';

const TABS: { value: Tab; label: string }[] = [
  { value: 'identity', label: 'Identity' },
  { value: 'play', label: 'Play' },
  { value: 'voice', label: 'Voice' },
  { value: 'model', label: 'Model' },
];

const PRESETS: DifficultyId[] = ['beginner', 'casual', 'club', 'expert', 'custom'];

const RISK_HINTS: Record<Risk, string> = {
  1: 'Careful and solid. Rarely gambles.',
  2: 'Steady, with an occasional idea.',
  3: 'Balanced. Takes a chance when it looks good.',
  4: 'Bold. Likes attacks and checks.',
  5: 'Reckless. Chases fireworks and forgives nothing.',
};

const toList = (text: string, maxItems: number, maxLength: number): string[] =>
  text
    .split(',')
    .map((item) => item.trim().slice(0, maxLength))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);

export default function EditorScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : 'new';

  const [draft, setDraft] = useState<Bot | null>(() => {
    if (id === 'new') {
      const palette = MONOGRAM_COLORS;
      return createMind({
        avatar: { kind: 'monogram', color: palette[getMinds().length % palette.length] },
      });
    }
    return getMind(id);
  });
  const [tab, setTab] = useState<Tab>('identity');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const changeTab = (next: Tab) => {
    setTab(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  if (!draft) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>This mind is not here</Text>
          <Text style={styles.missingText}>It may have been deleted.</Text>
          <Button label="Back to Minds" onPress={() => router.replace('/minds')} />
        </View>
      </SafeAreaView>
    );
  }

  const patch = (next: Partial<Bot>) => {
    setDraft((current) => (current ? { ...current, ...next } : current));
  };
  const patchPersona = (next: Partial<Persona>) => {
    setDraft((current) =>
      current ? { ...current, persona: { ...current.persona, ...next } } : current,
    );
  };

  const isNew = id === 'new';
  const canSave = draft.persona.name.trim().length > 0;

  const save = () => {
    const current = draft;
    if (!current || !canSave) return;
    const name = current.persona.name.trim().slice(0, PERSONA_LIMITS.name);
    upsertMind({
      ...current,
      id: current.id || newMindId(name),
      persona: { ...current.persona, name },
    });
    router.back();
  };

  const setPreset = (preset: DifficultyId) => {
    const base: Difficulty = preset === 'custom' ? { ...DEFAULT_CUSTOM_DIFFICULTY } : difficultyFor(preset);
    patch({ difficulty: { ...base, preset }, temperature: base.temperature });
  };

  const patchDifficulty = (next: Partial<Difficulty>) => {
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        difficulty: { ...current.difficulty, ...next, preset: 'custom' },
        temperature: next.temperature !== undefined ? next.temperature : current.temperature,
      };
    });
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      patch({ avatar: { kind: 'photo', uri: result.assets[0].uri } });
    }
  };

  const custom = draft.difficulty.preset === 'custom';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={styles.iconButton}
        >
          <Icon name="back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {isNew ? 'New mind' : 'Edit mind'}
        </Text>
        <Button label="Save" size="sm" variant="primary" onPress={save} disabled={!canSave} />
      </View>

      <View style={styles.tabs}>
        <Segmented options={TABS} value={tab} onChange={changeTab} />
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab === 'identity' ? (
          <>
            <View style={styles.preview}>
              <Monogram avatar={draft.avatar} name={draft.persona.name || '?'} size={80} />
              <Text style={styles.previewName} numberOfLines={1}>
                {draft.persona.name.trim() || 'Unnamed mind'}
              </Text>
              <Text style={styles.previewTagline} numberOfLines={2}>
                {draft.persona.tagline.trim() || 'No tagline yet.'}
              </Text>
            </View>

            <Card>
              <SectionTitle>Name and tagline</SectionTitle>
              <TextField
                label="Name"
                value={draft.persona.name}
                onChangeText={(text) => patchPersona({ name: text.slice(0, PERSONA_LIMITS.name) })}
                placeholder="Give this mind a name"
                maxLength={PERSONA_LIMITS.name}
              />
              <TextField
                label="Tagline"
                value={draft.persona.tagline}
                onChangeText={(text) => patchPersona({ tagline: text.slice(0, PERSONA_LIMITS.tagline) })}
                placeholder="One line about this mind"
                maxLength={PERSONA_LIMITS.tagline}
              />
            </Card>

            <Card>
              <SectionTitle>Monogram</SectionTitle>
              <View style={styles.swatches}>
                {MONOGRAM_COLORS.map((color: MonogramColor) => {
                  const active = draft.avatar.kind === 'monogram' && draft.avatar.color === color;
                  return (
                    <Pressable
                      key={color}
                      accessibilityRole="button"
                      accessibilityLabel={`Monogram colour ${color}`}
                      hitSlop={4}
                      onPress={() => patch({ avatar: { kind: 'monogram', color } })}
                      style={[
                        styles.swatch,
                        { backgroundColor: MONOGRAM_FILL[color] },
                        active && { borderColor: colors.text, borderWidth: 3 },
                      ]}
                    >
                      {active ? <Icon name="check" size={18} color="#FFFFFF" /> : null}
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.photoRow}>
                <Button label="Use a photo" size="sm" onPress={() => void pickPhoto()} />
                {draft.avatar.kind === 'photo' ? (
                  <Button
                    label="Use initials"
                    size="sm"
                    variant="quiet"
                    onPress={() => patch({ avatar: { kind: 'monogram', color: 'blue' } })}
                  />
                ) : null}
              </View>
              <Hint>A photo stays on this device. A monogram is the simple choice.</Hint>
            </Card>
          </>
        ) : null}

        {tab === 'play' ? (
          <>
            <Card>
              <SectionTitle>Difficulty</SectionTitle>
              <View style={styles.chips}>
                {PRESETS.map((preset) => (
                  <Chip
                    key={preset}
                    label={DIFFICULTY_LABELS[preset]}
                    active={draft.difficulty.preset === preset}
                    onPress={() => setPreset(preset)}
                  />
                ))}
              </View>
              <Hint>
                Hint {draft.difficulty.hintLevel} of 3 · blunder{' '}
                {Math.round(draft.difficulty.blunderChance * 100)}% · memory{' '}
                {draft.difficulty.memoryPlies} plies
              </Hint>
            </Card>

            {custom ? (
              <Card>
                <SectionTitle>Fine tune</SectionTitle>
                <Stepper
                  label="Hint level (0–3)"
                  text={`${draft.difficulty.hintLevel}`}
                  canDecrease={draft.difficulty.hintLevel > 0}
                  canIncrease={draft.difficulty.hintLevel < 3}
                  onDecrease={() =>
                    patchDifficulty({ hintLevel: Math.max(0, draft.difficulty.hintLevel - 1) as 0 | 1 | 2 | 3 })
                  }
                  onIncrease={() =>
                    patchDifficulty({ hintLevel: Math.min(3, draft.difficulty.hintLevel + 1) as 0 | 1 | 2 | 3 })
                  }
                />
                <Stepper
                  label="Blunder chance"
                  text={`${Math.round(draft.difficulty.blunderChance * 100)}%`}
                  canDecrease={draft.difficulty.blunderChance > 0}
                  canIncrease={draft.difficulty.blunderChance < 0.6}
                  onDecrease={() =>
                    patchDifficulty({
                      blunderChance: Number(Math.max(0, draft.difficulty.blunderChance - 0.02).toFixed(2)),
                    })
                  }
                  onIncrease={() =>
                    patchDifficulty({
                      blunderChance: Number(Math.min(0.6, draft.difficulty.blunderChance + 0.02).toFixed(2)),
                    })
                  }
                />
                <Stepper
                  label="Memory (plies)"
                  text={`${draft.difficulty.memoryPlies}`}
                  canDecrease={draft.difficulty.memoryPlies > 2}
                  canIncrease={draft.difficulty.memoryPlies < 200}
                  onDecrease={() =>
                    patchDifficulty({ memoryPlies: Math.max(2, draft.difficulty.memoryPlies - 2) })
                  }
                  onIncrease={() =>
                    patchDifficulty({ memoryPlies: Math.min(200, draft.difficulty.memoryPlies + 2) })
                  }
                />
                <Stepper
                  label="Temperature"
                  text={draft.difficulty.temperature.toFixed(2)}
                  canDecrease={draft.difficulty.temperature > 0}
                  canIncrease={draft.difficulty.temperature < 1.2}
                  onDecrease={() =>
                    patchDifficulty({
                      temperature: Number(Math.max(0, draft.difficulty.temperature - 0.05).toFixed(2)),
                    })
                  }
                  onIncrease={() =>
                    patchDifficulty({
                      temperature: Number(Math.min(1.2, draft.difficulty.temperature + 0.05).toFixed(2)),
                    })
                  }
                />
                <Stepper
                  label="Discipline"
                  text={draft.difficulty.discipline.toFixed(2)}
                  canDecrease={draft.difficulty.discipline > 0}
                  canIncrease={draft.difficulty.discipline < 1}
                  onDecrease={() =>
                    patchDifficulty({
                      discipline: Number(Math.max(0, draft.difficulty.discipline - 0.1).toFixed(2)),
                    })
                  }
                  onIncrease={() =>
                    patchDifficulty({
                      discipline: Number(Math.min(1, draft.difficulty.discipline + 0.1).toFixed(2)),
                    })
                  }
                />
                <Stepper
                  label="Chattiness"
                  text={draft.difficulty.chattiness.toFixed(2)}
                  canDecrease={draft.difficulty.chattiness > 0}
                  canIncrease={draft.difficulty.chattiness < 1}
                  onDecrease={() =>
                    patchDifficulty({
                      chattiness: Number(Math.max(0, draft.difficulty.chattiness - 0.1).toFixed(2)),
                    })
                  }
                  onIncrease={() =>
                    patchDifficulty({
                      chattiness: Number(Math.min(1, draft.difficulty.chattiness + 0.1).toFixed(2)),
                    })
                  }
                />
              </Card>
            ) : null}

            <Card>
              <SectionTitle>Risk appetite</SectionTitle>
              <Stepper
                label="1 careful, 5 reckless"
                text={`${draft.persona.risk} / 5`}
                canDecrease={draft.persona.risk > 1}
                canIncrease={draft.persona.risk < 5}
                onDecrease={() => patchPersona({ risk: Math.max(1, draft.persona.risk - 1) as Risk })}
                onIncrease={() => patchPersona({ risk: Math.min(5, draft.persona.risk + 1) as Risk })}
              />
              <Hint>{RISK_HINTS[draft.persona.risk]}</Hint>
            </Card>
          </>
        ) : null}

        {tab === 'voice' ? (
          <>
            <Card>
              <SectionTitle>Voice</SectionTitle>
              <TextField
                label="How this mind talks"
                value={draft.persona.voice}
                onChangeText={(text) => patchPersona({ voice: text.slice(0, PERSONA_LIMITS.voice) })}
                placeholder="Tone, habits, favourite words…"
                multiline
                maxLength={PERSONA_LIMITS.voice}
              />
              <TextField
                label="Catchphrases (comma-separated)"
                value={draft.persona.catchphrases.join(', ')}
                onChangeText={(text) =>
                  patchPersona({
                    catchphrases: toList(
                      text,
                      PERSONA_LIMITS.catchphrases,
                      PERSONA_LIMITS.catchphraseLength,
                    ),
                  })
                }
                placeholder="Up to three short phrases"
              />
            </Card>

            <Card>
              <SectionTitle>Reactions</SectionTitle>
              <TextField
                label="When winning"
                value={draft.persona.whenWinning}
                onChangeText={(text) => patchPersona({ whenWinning: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="How does it act when it is ahead?"
              />
              <TextField
                label="When losing"
                value={draft.persona.whenLosing}
                onChangeText={(text) => patchPersona({ whenLosing: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="How does it act when it is behind?"
              />
              <TextField
                label="On a capture"
                value={draft.persona.onCapture}
                onChangeText={(text) => patchPersona({ onCapture: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="What does it say when it takes a piece?"
              />
              <TextField
                label="When it loses a piece"
                value={draft.persona.onLoss}
                onChangeText={(text) => patchPersona({ onLoss: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="What does it say when it loses one?"
              />
              <TextField
                label="What makes it angry"
                value={draft.persona.angryTriggers}
                onChangeText={(text) => patchPersona({ angryTriggers: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="Optional"
              />
              <TextField
                label="How it shows anger"
                value={draft.persona.angerStyle}
                onChangeText={(text) => patchPersona({ angerStyle: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="Optional"
              />
              <TextField
                label="Proud of"
                value={draft.persona.proudOf}
                onChangeText={(text) => patchPersona({ proudOf: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="Optional"
              />
              <TextField
                label="Against a weaker opponent"
                value={draft.persona.vsWeaker}
                onChangeText={(text) => patchPersona({ vsWeaker: text.slice(0, PERSONA_LIMITS.field) })}
                placeholder="Optional"
              />
              <TextField
                label="Never says or does (comma-separated)"
                value={draft.persona.never.join(', ')}
                onChangeText={(text) =>
                  patchPersona({ never: toList(text, PERSONA_LIMITS.neverItems, PERSONA_LIMITS.neverLength) })
                }
                placeholder="Up to five short rules"
              />
              <Hint>
                With a real provider, this text is sent to that provider. With the offline provider,
                it stays on the phone.
              </Hint>
            </Card>
          </>
        ) : null}

        {tab === 'model' ? (
          <Card>
            <SectionTitle>Model</SectionTitle>
            <ProviderFields bot={draft} onPatch={patch} />
            <Hint>
              The provider, model and key are for this mind. Keys are kept on this device only.
            </Hint>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingHorizontal: S.lg,
      paddingTop: S.sm,
      paddingBottom: S.sm,
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    topTitle: { ...TYPE.headline, color: colors.text, flex: 1 },
    tabs: { paddingHorizontal: S.lg, paddingBottom: S.sm },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.giant },
    preview: { alignItems: 'center', gap: 6, paddingVertical: S.sm },
    previewName: { ...TYPE.headline, color: colors.text },
    previewTagline: { ...TYPE.caption, color: colors.textMuted, textAlign: 'center' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
    swatch: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: 'transparent',
    },
    photoRow: { flexDirection: 'row', gap: S.sm, alignItems: 'center' },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text },
    missingText: { ...TYPE.body, color: colors.textMuted },
  });
