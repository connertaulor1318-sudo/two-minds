import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import type { Bot, Side } from '../types/bot';
import { sideLabel } from '../types/bot';
import { SHEET_HELP, SHEET_PROMPT } from '../prompts/sheetPrompt';
import { parsePersonaSheet, type SheetParse } from '../logic/sheet';
import { sheetTextFrom } from '../logic/sheetAI';
import { difficultyFor } from '../logic/difficulty';
import { mergeProfilePatch } from '../logic/profile';
import { createMind, getTableBots, setSlot, upsertMind } from '../state/minds';
import { SheetAI } from '../components/SheetAI';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { ScrollArea } from '../ui/Scrollbar';
import { SCROLLBAR } from '../ui/scrollbarCore';
import { Icon } from '../ui/Icons';
import { TextField } from '../ui/TextField';
import { ChestArt } from '../ui/ChestArt';
import { copyText } from '../ui/clipboard';
import { useDesktopLayout, desktopFormStyle } from '../design/layout';

export default function ChestScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const reduce = useReducedMotion();
  const router = useRouter();
  const wide = useDesktopLayout();
  const params = useLocalSearchParams<{ slot?: string }>();
  const slot: Side | null = params.slot === 'w' ? 'w' : params.slot === 'b' ? 'b' : null;

  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sheetText, setSheetText] = useState('');
  const [parsed, setParsed] = useState<SheetParse | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const [usedSides, setUsedSides] = useState<Side[]>([]);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Helpers use the default model when it is on, else the White mind's model.
  const [assistBot] = useState<Bot>(() => getTableBots()?.white ?? createMind());

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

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
    const ok = await copyText(SHEET_PROMPT);
    setCopied(ok);
    if (ok) {
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2200);
    }
  };

  const readSheet = () => {
    setApplied(null);
    setUsedSides([]);
    setParsed(parsePersonaSheet(sheetText));
  };

  const applyFor = (side: Side) => {
    if (!parsed || usedSides.includes(side)) return;
    setUsedSides(sides => (sides.includes(side) ? sides : [...sides, side]));
    const difficulty = difficultyFor('club');
    const mind = createMind({
      persona: parsed.persona,
      avatar: { kind: 'monogram', color: side === 'w' ? 'blue' : 'rose' },
      difficulty,
      temperature: difficulty.temperature,
      profile: mergeProfilePatch(undefined, parsed.persona, parsed.profile ?? {}),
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

      <ScrollArea contentContainerStyle={[styles.content, wide && desktopFormStyle]} keyboardShouldPersistTaps="handled">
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

            <Animated.View
              entering={reduce ? undefined : FadeInDown.duration(300).delay(420)}
              style={styles.cards}
            >
            <Card>
              <SectionTitle>1 · Copy the sheet prompt</SectionTitle>
              <View style={styles.promptBox}>
                <ScrollArea style={styles.promptScroll} gutter={SCROLLBAR.gutter} nestedScrollEnabled>
                  <Text style={styles.promptText} selectable>
                    {SHEET_PROMPT}
                  </Text>
                </ScrollArea>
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
                        {parsed.profile?.title || parsed.persona.tagline}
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

                  <SheetAI
                    bot={assistBot}
                    persona={parsed.persona}
                    profile={parsed.profile}
                    onApply={({ persona, profile }) => {
                      const nextProfile = { ...(parsed.profile ?? {}), ...profile };
                      const nextText = sheetTextFrom(persona, nextProfile);
                      setSheetText(nextText);
                      setParsed(parsePersonaSheet(nextText));
                      setApplied(null);
                      setUsedSides([]);
                    }}
                  />

                  {slot ? (
                    <Button
                      label={`Create the ${sideLabel(slot)} mind`}
                      variant="primary"
                      onPress={() => applyFor(slot)}
                      disabled={usedSides.includes(slot)}
                    />
                  ) : (
                    <View style={styles.useRow}>
                      <Button
                        label="Use for White"
                        variant="primary"
                        onPress={() => applyFor('w')}
                        disabled={usedSides.includes('w')}
                        style={styles.flex}
                      />
                      <Button
                        label="Use for Black"
                        onPress={() => applyFor('b')}
                        disabled={usedSides.includes('b')}
                        style={styles.flex}
                      />
                    </View>
                  )}
                  {applied ? <Text style={styles.applied}>{applied}</Text> : null}
                </View>
              ) : null}
            </Card>
            </Animated.View>
          </>
        )}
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
    cards: { gap: S.md },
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
