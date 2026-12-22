import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import type { DifficultyId, Side } from '../types/bot';
import { blankPersona, PERSONA_LIMITS, type Risk } from '../types/persona';
import { DIFFICULTY_LABELS, difficultyFor } from '../logic/difficulty';
import { autoProfile } from '../logic/profile';
import { createMind, getMinds, getTableSlots, setSlot, upsertMind } from '../state/minds';
import { useStyles } from '../state/theme';
import { S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, SideTag, Stepper } from '../ui/Controls';
import { TextField } from '../ui/TextField';
import { desktopFormStyle, useDesktopLayout } from '../design/layout';
import { ScrollArea } from '../ui/Scrollbar';

const PRESETS: DifficultyId[] = ['beginner', 'casual', 'club', 'expert'];

function StepForm({ side, onDone }: { side: Side; onDone: () => void }) {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const wide = useDesktopLayout();
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [voice, setVoice] = useState('');
  const [preset, setPreset] = useState<DifficultyId>('club');
  const [risk, setRisk] = useState(3);
  const creating = useRef(false);

  const color = side === 'w' ? 'blue' : 'rose';
  const canCreate = name.trim().length > 0;

  const create = () => {
    if (!canCreate || creating.current) return;
    creating.current = true;
    const difficulty = difficultyFor(preset);
    const persona = {
      ...blankPersona(),
      name: name.trim().slice(0, PERSONA_LIMITS.name),
      tagline: tagline.trim().slice(0, PERSONA_LIMITS.tagline),
      voice: voice.trim().slice(0, PERSONA_LIMITS.voice),
      risk: risk as Risk,
    };
    const mind = createMind({
      persona,
      difficulty,
      temperature: difficulty.temperature,
      avatar: { kind: 'monogram', color },
      profile: autoProfile(persona),
    });
    upsertMind(mind);
    setSlot(side, mind.id);
    onDone();
  };

  return (
    <ScrollArea contentContainerStyle={[styles.content, wide && desktopFormStyle]} keyboardShouldPersistTaps="handled">
      <View style={styles.preview}>
        <Monogram avatar={{ kind: 'monogram', color }} name={name || '?'} size={76} />
        <Text style={styles.previewName} numberOfLines={1}>
          {name.trim() || `${side === 'w' ? 'White' : 'Black'} mind`}
        </Text>
        <View style={styles.previewTag}>
          <SideTag side={side} />
        </View>
      </View>

      <Card>
        <SectionTitle>Identity</SectionTitle>
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder={side === 'w' ? 'e.g. First Light' : 'e.g. Night Shift'}
          maxLength={PERSONA_LIMITS.name}
          autoFocus
        />
        <TextField
          label="Tagline (optional)"
          value={tagline}
          onChangeText={setTagline}
          placeholder="One line about this mind"
          maxLength={PERSONA_LIMITS.tagline}
        />
      </Card>

      <Card>
        <SectionTitle>How it plays</SectionTitle>
        <View style={styles.chips}>
          {PRESETS.map((item) => (
            <Chip
              key={item}
              label={DIFFICULTY_LABELS[item]}
              active={preset === item}
              onPress={() => setPreset(item)}
            />
          ))}
        </View>
        <Stepper
          label="Risk appetite"
          text={`${risk} / 5`}
          canDecrease={risk > 1}
          canIncrease={risk < 5}
          onDecrease={() => setRisk((value) => Math.max(1, value - 1))}
          onIncrease={() => setRisk((value) => Math.min(5, value + 1))}
        />
        <Hint>1 is careful, 5 is reckless.</Hint>
      </Card>

      <Card>
        <SectionTitle>How it talks (optional)</SectionTitle>
        <TextField
          value={voice}
          onChangeText={setVoice}
          placeholder="Voice and style: short or long, warm or cold, loud or quiet…"
          multiline
          maxLength={PERSONA_LIMITS.voice}
        />
        <Hint>You can add catchphrases, reactions and more in the editor later.</Hint>
      </Card>

      <Button
        label={`Create the ${side === 'w' ? 'White' : 'Black'} mind`}
        variant="primary"
        onPress={create}
        disabled={!canCreate}
      />
      <Button
        label="Make it with AI instead"
        icon="chest"
        variant="quiet"
        onPress={() => router.push(`/chest?slot=${side}`)}
      />
    </ScrollArea>
  );
}

export default function OnboardingScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const wide = useDesktopLayout();
  const [slots, setSlots] = useState(() => getTableSlots());

  const refresh = useCallback(() => {
    setSlots(getTableSlots());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const minds = getMinds();
  const hasWhite = slots.white !== null && minds.some((mind) => mind.id === slots.white);
  const hasBlack = slots.black !== null && minds.some((mind) => mind.id === slots.black);

  useEffect(() => {
    if (hasWhite && hasBlack) router.replace('/');
  }, [hasWhite, hasBlack, router]);

  if (hasWhite && hasBlack) {
    return <SafeAreaView style={styles.safe} edges={['top', 'bottom']} />;
  }

  const side: Side = hasWhite ? 'b' : 'w';
  const stepNumber = side === 'w' ? 1 : 2;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={[styles.top, wide && desktopFormStyle]}>
        <View style={styles.topRow}>
          <Text style={styles.wordmark}>Two Minds</Text>
          <Text style={styles.stepText}>Step {stepNumber} of 2</Text>
        </View>
        <View style={styles.dots}>
          <View style={[styles.dot, stepNumber >= 1 && styles.dotActive]} />
          <View style={[styles.dot, stepNumber >= 2 && styles.dotActive]} />
        </View>
        <Text style={styles.title}>
          {side === 'w' ? 'Create the White mind' : 'Create the Black mind'}
        </Text>
        <Text style={styles.subtitle}>
          {side === 'w'
            ? 'Two minds play each other. Start with the one that moves first.'
            : 'Now the one that answers. Same board, its own style.'}
        </Text>
      </View>
      <StepForm key={side} side={side} onDone={refresh} />
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    top: { paddingHorizontal: S.lg, paddingTop: S.lg, gap: S.sm },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    wordmark: { ...TYPE.headline, color: colors.text },
    stepText: { ...TYPE.overline, color: colors.textFaint, textTransform: 'uppercase' },
    dots: { flexDirection: 'row', gap: 6 },
    dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
    dotActive: { backgroundColor: colors.accent },
    title: { ...TYPE.title, color: colors.text },
    subtitle: { ...TYPE.body, color: colors.textMuted },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.giant },
    preview: { alignItems: 'center', gap: S.sm, paddingVertical: S.md },
    previewName: { ...TYPE.headline, color: colors.text, maxWidth: '90%' },
    previewTag: { alignItems: 'center' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  });
