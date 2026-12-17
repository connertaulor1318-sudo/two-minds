import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BANNERS, PROFILE_LIMITS, type BannerStyle, type CharacterProfile } from '../types/profile';
import { getMind, updateMind } from '../state/minds';
import { generateProfile } from '../logic/profileAI';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip } from '../ui/Controls';
import { Icon } from '../ui/Icons';
import { TextField } from '../ui/TextField';

export default function ProfileEditScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const mind = getMind(id);
  const [draft, setDraft] = useState<CharacterProfile | null>(() => (mind ? { ...mind.profile } : null));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (!mind || !draft) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>This mind is not here</Text>
          <Button label="Back to Minds" onPress={() => router.replace('/minds')} />
        </View>
      </SafeAreaView>
    );
  }

  const patch = (next: Partial<CharacterProfile>) => {
    setDraft((current) => (current ? { ...current, ...next } : current));
  };

  const save = () => {
    updateMind(mind.id, {
      profile: { ...draft, updatedAt: Date.now(), updatedBy: 'player' },
    });
    router.back();
  };

  const regenerate = async () => {
    if (busy) return;
    setBusy(true);
    const result = await generateProfile({ ...mind, profile: draft }, draft);
    setDraft(result.profile);
    setNote(result.note);
    setBusy(false);
  };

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
          Edit profile
        </Text>
        <Button label="Save" size="sm" variant="primary" onPress={save} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          <Banner style={draft.banner} width={280} height={96} />
          <Text style={styles.previewName} numberOfLines={1}>
            {mind.persona.name}
          </Text>
          <Text style={styles.previewTitle} numberOfLines={1}>
            {draft.title || 'No title yet'}
          </Text>
        </View>

        <Card>
          <SectionTitle>Banner</SectionTitle>
          <View style={styles.chips}>
            {BANNERS.map((banner) => (
              <Chip
                key={banner.id}
                label={banner.label}
                active={draft.banner === banner.id}
                small
                onPress={() => patch({ banner: banner.id as BannerStyle })}
              />
            ))}
          </View>
        </Card>

        <Card>
          <SectionTitle>Public profile</SectionTitle>
          <TextField
            label="Title"
            value={draft.title}
            onChangeText={(text) => patch({ title: text.slice(0, PROFILE_LIMITS.title) })}
            placeholder="e.g. The Clockwork Duelist"
            maxLength={PROFILE_LIMITS.title}
          />
          <TextField
            label="Bio"
            value={draft.bio}
            onChangeText={(text) => patch({ bio: text.slice(0, PROFILE_LIMITS.bio) })}
            placeholder="A short story for the profile page"
            multiline
            maxLength={PROFILE_LIMITS.bio}
          />
          <TextField
            label="Motto"
            value={draft.motto}
            onChangeText={(text) => patch({ motto: text.slice(0, PROFILE_LIMITS.motto) })}
            placeholder="One line to live by"
            maxLength={PROFILE_LIMITS.motto}
          />
          <TextField
            label="Likes"
            value={draft.likes}
            onChangeText={(text) => patch({ likes: text.slice(0, PROFILE_LIMITS.likes) })}
            placeholder="gambits, open files, quiet rooms"
            maxLength={PROFILE_LIMITS.likes}
          />
          <TextField
            label="Dislikes"
            value={draft.dislikes}
            onChangeText={(text) => patch({ dislikes: text.slice(0, PROFILE_LIMITS.dislikes) })}
            placeholder="slow play, noise, early trades"
            maxLength={PROFILE_LIMITS.dislikes}
          />
        </Card>

        <Card>
          <SectionTitle>Private notes and mood</SectionTitle>
          <TextField
            label="Mood right now"
            value={draft.moodNote}
            onChangeText={(text) => patch({ moodNote: text.slice(0, PROFILE_LIMITS.moodNote) })}
            placeholder="How this mind feels today"
            maxLength={PROFILE_LIMITS.moodNote}
          />
          <TextField
            label="Notes"
            value={draft.notes}
            onChangeText={(text) => patch({ notes: text.slice(0, PROFILE_LIMITS.notes) })}
            placeholder="Diary lines, rivalries, things to remember"
            multiline
            maxLength={PROFILE_LIMITS.notes}
          />
          <Hint>
            The mind can also write here itself after games. Turn that off in Settings if you want
            the profile to stay as you wrote it.
          </Hint>
        </Card>

        <Button
          label={busy ? 'Writing…' : 'Regenerate with AI'}
          icon="chest"
          onPress={() => void regenerate()}
          disabled={busy}
        />
        {note ? <Text style={styles.note}>{note}</Text> : null}
        <Hint>
          With the Mock provider or no key, the profile is written locally from the character sheet
          and costs no calls. With a real key, one model call writes it.
        </Hint>
        <Button label="Save profile" variant="primary" onPress={save} />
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
      paddingVertical: S.sm,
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
    content: { padding: S.lg, gap: S.md, paddingBottom: S.giant },
    preview: { alignItems: 'center', gap: 6, paddingVertical: S.sm },
    previewName: { ...TYPE.headline, color: colors.text },
    previewTitle: { ...TYPE.caption, color: colors.accent },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    note: { ...TYPE.caption, color: colors.success },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text },
  });
