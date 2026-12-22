import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { pickProfilePhoto } from '../ui/profilePhoto';
import type { Bot, Difficulty, DifficultyId, MonogramColor } from '../types/bot';
import { MONOGRAM_COLORS } from '../types/bot';
import { PERSONA_LIMITS, type Persona, type Risk } from '../types/persona';
import {
  DEFAULT_CUSTOM_DIFFICULTY,
  DIFFICULTY_LABELS,
  difficultyFor,
} from '../logic/difficulty';
import { BANNERS, PROFILE_LIMITS, type BannerStyle, type CharacterProfile } from '../types/profile';
import { profileForSave, withPlayerEdit } from '../logic/profile';
import { generateProfile } from '../logic/profileAI';
import { createMind, getMind, getMinds, newMindId, upsertMind } from '../state/minds';
import { useColors, useStyles } from '../state/theme';
import { MONOGRAM_FILL, S, TYPE, type Palette } from '../design/tokens';
import { ProviderFields } from '../components/ProviderFields';
import { ScrollArea } from '../ui/Scrollbar';
import { SheetAI } from '../components/SheetAI';
import { Monogram } from '../ui/Avatar';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, Segmented, Stepper } from '../ui/Controls';
import { Icon } from '../ui/Icons';
import { TextField } from '../ui/TextField';
import { desktopFormStyle, useDesktopLayout } from '../design/layout';

type Tab = 'identity' | 'play' | 'voice' | 'profile' | 'model';

const TABS: { value: Tab; label: string }[] = [
  { value: 'identity', label: 'Identity' },
  { value: 'play', label: 'Play' },
  { value: 'voice', label: 'Voice' },
  { value: 'profile', label: 'Profile' },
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
  const wide = useDesktopLayout();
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
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNote, setProfileNote] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollArea>>(null);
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
  const patchProfile = (next: Partial<CharacterProfile>) => {
    setDraft((current) =>
      current ? { ...current, profile: withPlayerEdit(current.profile, next) } : current,
    );
  };

  const makeProfile = async () => {
    const current = draft;
    if (!current || profileBusy) return;
    setProfileBusy(true);
    try {
      const result = await generateProfile(current);
      patch({ profile: result.profile });
      setProfileNote(result.note);
    } finally {
      setProfileBusy(false);
    }
  };

  const isNew = id === 'new';
  const canSave = draft.persona.name.trim().length > 0;

  const save = () => {
    const current = draft;
    if (!current || !canSave) return;
    const name = current.persona.name.trim().slice(0, PERSONA_LIMITS.name);
    const persona = { ...current.persona, name };
    upsertMind({
      ...current,
      id: current.id || newMindId(name),
      persona,
      profile: profileForSave(current.profile, persona),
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
    const uri = await pickProfilePhoto();
    if (uri) patch({ avatar: { kind: 'photo', uri } });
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

      <View style={[styles.tabs, wide && desktopFormStyle]}>
        <Segmented options={TABS} value={tab} onChange={changeTab} />
      </View>

      <ScrollArea ref={scrollRef} contentContainerStyle={[styles.content, wide && desktopFormStyle]} keyboardShouldPersistTaps="handled">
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

            <SheetAI
              bot={draft}
              persona={draft.persona}
              profile={draft.profile}
              onApply={({ persona, profile }) => {
                setDraft((current) =>
                  current
                    ? {
                        ...current,
                        persona: { ...current.persona, ...persona },
                        profile: {
                          ...current.profile,
                          ...profile,
                          updatedAt: Date.now(),
                          updatedBy: 'player',
                        },
                      }
                    : current,
                );
              }}
            />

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
                    onPress={() =>
                      patch({
                        avatar: {
                          kind: 'monogram',
                          color: draft.avatar.kind === 'monogram' ? draft.avatar.color : 'blue',
                        },
                      })
                    }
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
              <TextField
                label="Speech habits"
                value={draft.persona.speechStyle}
                onChangeText={(text) => patchPersona({ speechStyle: text.slice(0, PERSONA_LIMITS.speechStyle) })}
                placeholder="Pace, slang, favourite words, formality…"
                maxLength={PERSONA_LIMITS.speechStyle}
              />
              <TextField
                label="Temperament"
                value={draft.persona.temperament}
                onChangeText={(text) => patchPersona({ temperament: text.slice(0, PERSONA_LIMITS.temperament) })}
                placeholder="Warm, cold, proud, chaotic…"
                maxLength={PERSONA_LIMITS.temperament}
              />
              <TextField
                label="Humour"
                value={draft.persona.humour}
                onChangeText={(text) => patchPersona({ humour: text.slice(0, PERSONA_LIMITS.humour) })}
                placeholder="What it finds funny, or how dry it is"
                maxLength={PERSONA_LIMITS.humour}
              />
              <TextField
                label="Fears"
                value={draft.persona.fears}
                onChangeText={(text) => patchPersona({ fears: text.slice(0, PERSONA_LIMITS.fears) })}
                placeholder="What it fears or hates in a game"
                maxLength={PERSONA_LIMITS.fears}
              />
              <TextField
                label="Chess style"
                value={draft.persona.chessStyle}
                onChangeText={(text) => patchPersona({ chessStyle: text.slice(0, PERSONA_LIMITS.chessStyle) })}
                placeholder="Gambits, quiet builds, attacks, trades…"
                maxLength={PERSONA_LIMITS.chessStyle}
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

        {tab === 'profile' ? (
          <>
            <View style={styles.preview}>
              <Banner style={draft.profile.banner} width={280} height={96} />
              <Text style={styles.previewName} numberOfLines={1}>
                {draft.persona.name.trim() || 'Unnamed mind'}
              </Text>
              <Text style={styles.previewTagline} numberOfLines={1}>
                {draft.profile.title || 'No title yet'}
              </Text>
            </View>

            <Card>
              <SectionTitle>Banner</SectionTitle>
              <View style={styles.chips}>
                {BANNERS.map((banner) => (
                  <Chip
                    key={banner.id}
                    label={banner.label}
                    small
                    active={draft.profile.banner === banner.id}
                    onPress={() => patchProfile({ banner: banner.id as BannerStyle })}
                  />
                ))}
              </View>
            </Card>

            <Card>
              <SectionTitle>Character profile</SectionTitle>
              <TextField
                label="Title"
                value={draft.profile.title}
                onChangeText={(text) => patchProfile({ title: text.slice(0, PROFILE_LIMITS.title) })}
                placeholder="e.g. The Clockwork Duelist"
                maxLength={PROFILE_LIMITS.title}
              />
              <TextField
                label="Bio"
                value={draft.profile.bio}
                onChangeText={(text) => patchProfile({ bio: text.slice(0, PROFILE_LIMITS.bio) })}
                placeholder="A short story for the profile page"
                multiline
                maxLength={PROFILE_LIMITS.bio}
              />
              <TextField
                label="Motto"
                value={draft.profile.motto}
                onChangeText={(text) => patchProfile({ motto: text.slice(0, PROFILE_LIMITS.motto) })}
                placeholder="One line to live by"
                maxLength={PROFILE_LIMITS.motto}
              />
              <TextField
                label="Likes"
                value={draft.profile.likes}
                onChangeText={(text) => patchProfile({ likes: text.slice(0, PROFILE_LIMITS.likes) })}
                placeholder="gambits, open files, quiet rooms"
                maxLength={PROFILE_LIMITS.likes}
              />
              <TextField
                label="Dislikes"
                value={draft.profile.dislikes}
                onChangeText={(text) => patchProfile({ dislikes: text.slice(0, PROFILE_LIMITS.dislikes) })}
                placeholder="slow play, noise, early trades"
                maxLength={PROFILE_LIMITS.dislikes}
              />
              <TextField
                label="Notes"
                value={draft.profile.notes}
                onChangeText={(text) => patchProfile({ notes: text.slice(0, PROFILE_LIMITS.notes) })}
                placeholder="The mind's own notes and diary lines"
                multiline
                maxLength={PROFILE_LIMITS.notes}
              />
              <TextField
                label="Mood right now"
                value={draft.profile.moodNote}
                onChangeText={(text) => patchProfile({ moodNote: text.slice(0, PROFILE_LIMITS.moodNote) })}
                placeholder="How this mind feels today"
                maxLength={PROFILE_LIMITS.moodNote}
              />
              <Button
                label={profileBusy ? 'Writing…' : 'Generate profile'}
                icon="chest"
                onPress={() => void makeProfile()}
                disabled={profileBusy}
              />
              {profileNote ? <Text style={styles.profileNote}>{profileNote}</Text> : null}
              <Hint>
                The profile is written from the character sheet. With a real provider and key, one
                model call writes it. You can edit every field here.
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
      </ScrollArea>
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
    profileNote: { ...TYPE.caption, color: colors.success },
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
