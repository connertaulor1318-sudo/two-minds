import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import type { Bot, DifficultyId, Side } from '../types/bot';
import { DIFFICULTY_LABELS } from '../logic/difficulty';
import { getMinds } from '../state/minds';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip, Segmented } from '../ui/Controls';
import { Icon } from '../ui/Icons';
import { desktopFormStyle, useDesktopLayout } from '../design/layout';
import { ScrollArea } from '../ui/Scrollbar';

const PRESETS: Exclude<DifficultyId, 'custom'>[] = ['beginner', 'casual', 'club', 'expert'];

const COLOURS: readonly { value: Side; label: string }[] = [
  { value: 'w', label: 'White' },
  { value: 'b', label: 'Black' },
];

function presetFor(mind: Bot): Exclude<DifficultyId, 'custom'> {
  const preset = mind.difficulty.preset;
  return preset === 'custom' ? 'club' : preset;
}

/** Setup for a game where the human plays one persona they pick from the library. */
export default function VersusScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const [minds] = useState<Bot[]>(() => getMinds());
  const [selectedId, setSelectedId] = useState<string | null>(() => minds[0]?.id ?? null);
  const [colour, setColour] = useState<Side>('w');
  const [preset, setPreset] = useState<Exclude<DifficultyId, 'custom'>>(() =>
    minds[0] ? presetFor(minds[0]) : 'club',
  );

  const selected = minds.find((mind) => mind.id === selectedId) ?? null;

  const selectMind = (mind: Bot) => {
    setSelectedId(mind.id);
    setPreset(presetFor(mind));
  };

  const start = () => {
    if (!selected) return;
    router.push(`/persona-game?mind=${encodeURIComponent(selected.id)}&color=${colour}&preset=${preset}`);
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
        <Text style={styles.topTitle}>Play a persona</Text>
        <View style={styles.iconSpacer} />
      </View>

      <ScrollArea contentContainerStyle={[styles.content, wide && desktopFormStyle]}>
        <Hint>Pick one of your personas, your colour and its difficulty. You play on the board and can chat with it at any time.</Hint>

        <Card>
          <SectionTitle>Pick a persona</SectionTitle>
          {minds.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No personas yet. Create one in the Minds tab first.</Text>
              <Button label="Open Minds" icon="minds" size="sm" onPress={() => router.replace('/minds')} />
            </View>
          ) : (
            minds.map((mind) => {
              const active = mind.id === selectedId;
              return (
                <Pressable
                  key={mind.id}
                  onPress={() => selectMind(mind)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Play against ${mind.persona.name}`}
                  style={({ pressed }) => [
                    styles.pickRow,
                    active && styles.pickRowActive,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Monogram avatar={mind.avatar} name={mind.persona.name} size={40} />
                  <View style={styles.pickBody}>
                    <Text style={styles.pickName} numberOfLines={1}>
                      {mind.persona.name}
                    </Text>
                    <Text style={styles.pickMeta} numberOfLines={1}>
                      Elo {mind.elo ?? 1200} · {DIFFICULTY_LABELS[mind.difficulty.preset]} · risk {mind.persona.risk}
                    </Text>
                  </View>
                  {active ? <Icon name="check" size={20} color={colors.accent} /> : null}
                </Pressable>
              );
            })
          )}
        </Card>

        <Card>
          <SectionTitle>Your colour</SectionTitle>
          <Segmented options={COLOURS} value={colour} onChange={setColour} />
        </Card>

        <Card>
          <SectionTitle>Difficulty</SectionTitle>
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
          <Hint>This difficulty applies to this game only. The persona keeps its own saved difficulty.</Hint>
        </Card>

        <Button
          label={selected ? `Play ${selected.persona.name}` : 'Pick a persona'}
          icon="play"
          variant="primary"
          disabled={!selected}
          onPress={start}
        />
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
      paddingHorizontal: S.md,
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
    iconSpacer: { width: 40 },
    topTitle: { ...TYPE.label, color: colors.text, fontWeight: '700', flex: 1, textAlign: 'center' },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.huge },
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
    pickBody: { flex: 1, gap: 2 },
    pickName: { ...TYPE.bodyStrong, color: colors.text },
    pickMeta: { ...TYPE.caption, color: colors.textMuted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    empty: { gap: S.sm, alignItems: 'flex-start' },
    emptyText: { ...TYPE.body, color: colors.textMuted },
  });
