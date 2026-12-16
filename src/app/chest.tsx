import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { Side } from '../types/bot';
import { sideLabel } from '../types/bot';
import { SHEET_HELP, SHEET_PROMPT } from '../prompts/sheetPrompt';
import { parsePersonaSheet, type SheetParse } from '../logic/sheet';
import { difficultyFor } from '../logic/difficulty';
import { createMind, setSlot, upsertMind } from '../state/minds';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Icon } from '../ui/Icons';
import { TextField } from '../ui/TextField';

/** A simple geometric chest in the Duality palette. Tap it and the lid lifts. */
function ChestArt({ opened }: { opened: boolean }) {
  const colors = useColors();
  const reduce = useReducedMotion();
  const open = useSharedValue(opened ? 1 : 0);

  useEffect(() => {
    if (opened) open.value = reduce ? 1 : withTiming(1, { duration: 380 });
  }, [opened, reduce, open]);

  const lidStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -open.value * 30 },
      { rotate: `${-open.value * 10}deg` },
    ],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: open.value * 0.55,
    transform: [{ scale: 0.7 + open.value * 0.45 }],
  }));

  return (
    <Pressable
      onPress={() => undefined}
      accessibilityLabel={opened ? 'Open chest' : 'Tap the chest to open it'}
      style={stylesChest.stage}
    >
      <Animated.View
        pointerEvents="none"
        style={[stylesChest.glow, { backgroundColor: colors.accentSoft }, glowStyle]}
      />
      <Animated.View
        style={[
          stylesChest.lid,
          { backgroundColor: colors.accent, borderColor: colors.accent },
          lidStyle,
        ]}
      >
        <View style={[stylesChest.lidBand, { backgroundColor: colors.surface }]} />
      </Animated.View>
      <View style={[stylesChest.base, { backgroundColor: colors.surfaceRaised, borderColor: colors.line }]}>
        <View style={[stylesChest.baseBand, { backgroundColor: colors.accent }]} />
        <View style={[stylesChest.lock, { backgroundColor: colors.warning }]}>
          <View style={[stylesChest.lockHole, { backgroundColor: colors.bg }]} />
        </View>
      </View>
    </Pressable>
  );
}

export default function ChestScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ slot?: string }>();
  const slot: Side | null = params.slot === 'w' ? 'w' : params.slot === 'b' ? 'b' : null;

  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sheetText, setSheetText] = useState('');
  const [parsed, setParsed] = useState<SheetParse | null>(null);
  const [applied, setApplied] = useState<string | null>(null);

  const openChest = () => {
    if (opened) return;
    setOpened(true);
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // Haptics are a bonus.
      }
    }
  };

  const copyPrompt = async () => {
    try {
      await Clipboard.setStringAsync(SHEET_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const readSheet = () => {
    setApplied(null);
    setParsed(parsePersonaSheet(sheetText));
  };

  const useFor = (side: Side) => {
    if (!parsed) return;
    const difficulty = difficultyFor('club');
    const mind = createMind({
      persona: parsed.persona,
      avatar: { kind: 'monogram', color: side === 'w' ? 'blue' : 'rose' },
      difficulty,
      temperature: difficulty.temperature,
    });
    upsertMind(mind);
    setSlot(side, mind.id);
    if (slot) {
      router.replace('/onboarding');
      return;
    }
    setApplied(`${parsed.persona.name} now plays ${sideLabel(side)} and is in your library.`);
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
        <Text style={styles.topTitle}>The Chest</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!opened ? (
          <Pressable onPress={openChest} accessibilityRole="button" style={styles.intro}>
            <ChestArt opened={false} />
            <Text style={styles.introTitle}>Make a mind with AI help</Text>
            <Text style={styles.introText}>
              Copy the sheet prompt. Give it to ChatGPT, Claude or Gemini with your idea. Paste the
              sheet that comes back here. Nothing is sent from this app.
            </Text>
            <View style={styles.tapHint}>
              <Icon name="chest" size={16} color={colors.accent} />
              <Text style={styles.tapHintText}>Tap the chest to open it</Text>
            </View>
          </Pressable>
        ) : (
          <>
            <View style={styles.openedStage}>
              <ChestArt opened />
            </View>

            <Card>
              <SectionTitle>1 · Copy the sheet prompt</SectionTitle>
              <View style={styles.promptBox}>
                <ScrollView style={styles.promptScroll} nestedScrollEnabled>
                  <Text style={styles.promptText} selectable>
                    {SHEET_PROMPT}
                  </Text>
                </ScrollView>
              </View>
              <Button
                label={copied ? 'Copied' : 'Copy prompt'}
                icon="copy"
                variant="primary"
                onPress={() => void copyPrompt()}
              />
              <Hint>{SHEET_HELP}</Hint>
            </Card>

            <Card>
              <SectionTitle>2 · Paste the sheet</SectionTitle>
              <TextField
                value={sheetText}
                onChangeText={setSheetText}
                placeholder={'NAME: ...\nTAGLINE: ...\nVOICE: ...'}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button
                label="Read sheet"
                onPress={readSheet}
                disabled={sheetText.trim().length === 0}
              />

              {parsed ? (
                <View style={styles.preview}>
                  <View style={styles.previewHead}>
                    <Monogram
                      avatar={{ kind: 'monogram', color: 'amber' }}
                      name={parsed.persona.name}
                      size={52}
                    />
                    <View style={styles.previewBody}>
                      <Text style={styles.previewName} numberOfLines={1}>
                        {parsed.persona.name}
                      </Text>
                      <Text style={styles.previewTagline} numberOfLines={2}>
                        {parsed.persona.tagline}
                      </Text>
                      <Text style={styles.previewMeta}>
                        Risk {parsed.persona.risk} of 5
                        {parsed.persona.catchphrases.length > 0
                          ? ` · “${parsed.persona.catchphrases[0]}”`
                          : ''}
                      </Text>
                    </View>
                  </View>

                  {parsed.notes.length > 0 ? (
                    <View style={styles.notes}>
                      {parsed.notes.map((note, index) => (
                        <Text key={index} style={styles.noteLine}>
                          • {note}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {parsed.missing.length > 0 ? (
                    <Hint>
                      Not in the sheet: {parsed.missing.join(', ')}. You can fill them in the editor.
                    </Hint>
                  ) : null}

                  {slot ? (
                    <Button
                      label={`Create the ${sideLabel(slot)} mind`}
                      variant="primary"
                      onPress={() => useFor(slot)}
                    />
                  ) : (
                    <View style={styles.useRow}>
                      <Button
                        label="Use for White"
                        variant="primary"
                        onPress={() => useFor('w')}
                        style={styles.flex}
                      />
                      <Button label="Use for Black" onPress={() => useFor('b')} style={styles.flex} />
                    </View>
                  )}
                  {applied ? <Text style={styles.applied}>{applied}</Text> : null}
                </View>
              ) : null}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const stylesChest = StyleSheet.create({
  stage: {
    width: 180,
    height: 150,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  glow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    top: 0,
  },
  lid: {
    width: 150,
    height: 48,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: -4,
    zIndex: 2,
  },
  lidBand: { width: 22, height: 48, opacity: 0.85 },
  base: {
    width: 150,
    height: 84,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  baseBand: { position: 'absolute', left: 64, top: 0, bottom: 0, width: 22, opacity: 0.85 },
  lock: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockHole: { width: 9, height: 12, borderRadius: 4 },
});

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
    topTitle: { ...TYPE.headline, color: colors.text },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.giant },
    intro: {
      alignItems: 'center',
      gap: S.md,
      paddingVertical: S.xxl,
      paddingHorizontal: S.md,
    },
    introTitle: { ...TYPE.title, color: colors.text, textAlign: 'center' },
    introText: { ...TYPE.body, color: colors.textMuted, textAlign: 'center' },
    tapHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.pill,
      backgroundColor: colors.accentSoft,
    },
    tapHintText: { ...TYPE.label, color: colors.accent },
    openedStage: { alignItems: 'center' },
    promptBox: {
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
      padding: S.md,
    },
    promptScroll: { maxHeight: 190 },
    promptText: { ...TYPE.caption, color: colors.textMuted, lineHeight: 18 },
    preview: {
      gap: S.md,
      padding: S.md,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
    },
    previewHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    previewBody: { flex: 1, gap: 2 },
    previewName: { ...TYPE.bodyStrong, color: colors.text, fontSize: 16 },
    previewTagline: { ...TYPE.caption, color: colors.textMuted },
    previewMeta: { ...TYPE.caption, color: colors.textFaint },
    notes: { gap: 2 },
    noteLine: { ...TYPE.caption, color: colors.textMuted, lineHeight: 16 },
    useRow: { flexDirection: 'row', gap: S.sm },
    flex: { flex: 1 },
    applied: { ...TYPE.caption, color: colors.success },
  });
