import { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { SHEET_HELP, SHEET_PROMPT } from '../src/prompts/sheetPrompt';
import { parsePersonaSheet, type SheetParse } from '../src/logic/sheet';
import { updateBot } from '../src/state/bots';
import { AVATAR_FOR_ARCHETYPE } from '../src/presets/bots';
import { voiceForArchetype } from '../src/mock/voices';
import type { Side } from '../src/types/bot';
import { Avatar } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { RADIUS, SPACING, type Palette } from '../src/theme';
import { useColors, useStyles } from '../src/state/theme';

const MOTES = 10;

function Mote({ index, progress, width }: { index: number; progress: SharedValue<number>; width: number }) {
  const styles = useStyles(makeStyles);
  const style = useAnimatedStyle(() => {
    const phase = (progress.value + index / MOTES) % 1;
    return {
      opacity: Math.sin(Math.PI * phase) * 0.5,
      transform: [
        { translateY: -phase * 150 },
        { translateX: Math.sin((phase + index) * Math.PI * 2) * 14 },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.mote,
        { left: width * 0.1 + ((index * 47) % Math.round(width * 0.75)), bottom: width * 0.22 },
        style,
      ]}
    />
  );
}

interface ChestProps {
  width: number;
  open: SharedValue<number>;
  onPress: () => void;
  opened: boolean;
  motes: SharedValue<number>;
  showMotes: boolean;
}

function Chest({ width, open, onPress, opened, motes, showMotes }: ChestProps) {
  const styles = useStyles(makeStyles);
  // The lid hinges at the back: it lifts, leans back a little, and foreshortens.
  const lidStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(open.value, [0, 1], [0, -width * 0.24]) },
      { scaleY: interpolate(open.value, [0, 1], [1, 0.52]) },
      { rotate: `${interpolate(open.value, [0, 1], [0, -6])}deg` },
    ],
  }));

  const mouthStyle = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0, 1], [0, 1]),
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0, 1], [0.35, 0.95]),
    transform: [{ scale: interpolate(open.value, [0, 1], [0.85, 1.12]) }],
  }));

  const beamStyle = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0, 1], [0, 0.75]),
    transform: [{ scaleY: interpolate(open.value, [0, 1], [0.4, 1]) }],
  }));

  return (
    <View style={{ width, height: width * 0.8, alignItems: 'center' }}>
      <Animated.View pointerEvents="none" style={[styles.glow, { width: width * 1.5, height: width * 1.5 }, glowStyle]}>
        <Svg width={width * 1.5} height={width * 1.5}>
          <Defs>
            <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFD98A" stopOpacity={0.55} />
              <Stop offset="0.45" stopColor="#E8B84B" stopOpacity={0.22} />
              <Stop offset="1" stopColor="#E8B84B" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="50%" cy="50%" r="50%" fill="url(#glow)" />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[styles.beam, { width: width * 1.1, height: width * 0.95, top: -width * 0.55 }, beamStyle]}
      >
        <Svg width={width * 1.1} height={width * 0.95} viewBox="0 0 220 190">
          <Defs>
            <LinearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#FFE3A6" stopOpacity={0.85} />
              <Stop offset="0.6" stopColor="#E8B84B" stopOpacity={0.18} />
              <Stop offset="1" stopColor="#E8B84B" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d="M62 190 L158 190 L214 0 L6 0 Z" fill="url(#beam)" />
        </Svg>
      </Animated.View>

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={opened ? 'The chest is open' : 'Open the chest'}
        style={{ width, height: width * 0.8 }}
      >
        <Animated.View style={[styles.lidWrap, { width, height: width * 0.4167 }, lidStyle]}>
          <Svg width={width} height={width * 0.4167} viewBox="0 0 240 100">
            <Defs>
              <LinearGradient id="lidGold" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#E8B84B" />
                <Stop offset="0.5" stopColor="#B9822A" />
                <Stop offset="1" stopColor="#8A5C16" />
              </LinearGradient>
              <LinearGradient id="trim" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#B9822A" />
                <Stop offset="0.5" stopColor="#F6D98A" />
                <Stop offset="1" stopColor="#A9761F" />
              </LinearGradient>
            </Defs>
            <Path
              d="M16 96 L16 60 Q16 18 120 18 Q224 18 224 60 L224 96 Z"
              fill="url(#lidGold)"
              stroke="#F6D98A"
              strokeWidth={2}
            />
            <Rect x={16} y={84} width={208} height={12} fill="url(#trim)" />
            <Rect x={50} y={28} width={12} height={62} fill="#F6D98A" opacity={0.7} />
            <Rect x={178} y={28} width={12} height={62} fill="#F6D98A" opacity={0.7} />
            <Path d="M42 62 Q120 30 198 62" stroke="#FFE9B8" strokeWidth={2.5} fill="none" opacity={0.55} />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.mouth,
            {
              width: width * 0.8,
              top: width * 0.352,
              height: width * 0.09,
              borderRadius: width * 0.025,
            },
            mouthStyle,
          ]}
        >
          <View style={styles.mouthGlow} />
        </Animated.View>

        <View style={[styles.bodyWrap, { top: width * 0.2167, width }]}>
          <Svg width={width} height={width * 0.5833} viewBox="0 0 240 140">
            <Defs>
              <LinearGradient id="bodyGold" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#C08A2C" />
                <Stop offset="0.45" stopColor="#9A671C" />
                <Stop offset="1" stopColor="#5E3D0F" />
              </LinearGradient>
              <LinearGradient id="trim2" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#B9822A" />
                <Stop offset="0.5" stopColor="#F6D98A" />
                <Stop offset="1" stopColor="#A9761F" />
              </LinearGradient>
            </Defs>
            <Ellipse cx={120} cy={132} rx={104} ry={9} fill="#000000" opacity={0.45} />
            <Rect x={20} y={44} width={200} height={80} rx={10} fill="url(#bodyGold)" stroke="#E8B84B" strokeWidth={2} />
            <Rect x={14} y={38} width={212} height={14} rx={7} fill="url(#trim2)" />
            <Rect x={54} y={44} width={12} height={80} fill="#F6D98A" opacity={0.55} />
            <Rect x={174} y={44} width={12} height={80} fill="#F6D98A" opacity={0.55} />
            <Rect x={104} y={64} width={32} height={36} rx={6} fill="#F6D98A" stroke="#8A5F1A" strokeWidth={2} />
            <Circle cx={120} cy={78} r={6} fill="#5E3D0F" />
            <Path d="M117 82 L123 82 L121 94 L119 94 Z" fill="#5E3D0F" />
            <Rect x={30} y={122} width={18} height={9} rx={3} fill="#4A300B" />
            <Rect x={192} y={122} width={18} height={9} rx={3} fill="#4A300B" />
          </Svg>
        </View>
      </Pressable>

      {showMotes
        ? Array.from({ length: MOTES }, (_, index) => (
            <Mote key={index} index={index} progress={motes} width={width} />
          ))
        : null}
    </View>
  );
}

export default function ChestScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const styles = useStyles(makeStyles);
  const colors = useColors();

  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sheetText, setSheetText] = useState('');
  const [parsed, setParsed] = useState<SheetParse | null>(null);
  const [applied, setApplied] = useState<string | null>(null);

  const chestWidth = Math.min(width - 96, 300);
  const open = useSharedValue(0);
  const parchment = useSharedValue(0);
  const motes = useSharedValue(0);

  // Reduced motion: skip the theatre and show the open parchment at once.
  useEffect(() => {
    if (!reduceMotion) return;
    open.value = 1;
    parchment.value = 1;
    setOpened(true);
  }, [reduceMotion, open, parchment]);

  const openChest = useCallback(() => {
    if (opened) return;
    setOpened(true);
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // Haptics are a bonus. Nothing breaks without them.
      }
    }
    if (reduceMotion) {
      open.value = 1;
      parchment.value = 1;
      return;
    }
    open.value = withSpring(1, { damping: 15, stiffness: 110, mass: 0.9 });
    parchment.value = withDelay(430, withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) }));
    motes.value = withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false);
  }, [opened, reduceMotion, open, parchment, motes]);

  const parchmentStyle = useAnimatedStyle(() => ({
    opacity: parchment.value,
    transform: [
      { translateY: interpolate(parchment.value, [0, 1], [24, 0]) },
      { scaleY: interpolate(parchment.value, [0, 1], [0.08, 1]) },
    ],
  }));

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
    const persona = parsed.persona;
    updateBot(side, {
      persona,
      avatar: { kind: 'builtin', id: AVATAR_FOR_ARCHETYPE[persona.archetype] ?? 'mask' },
      mockVoiceId: voiceForArchetype(persona.archetype),
    });
    setApplied(`${persona.name} now plays ${side === 'w' ? 'White' : 'Black'}.`);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityRole="button">
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>The personality chest</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.room, { paddingTop: chestWidth * 0.62 }]}>
          <Chest
            width={chestWidth}
            open={open}
            onPress={openChest}
            opened={opened}
            motes={motes}
            showMotes={!reduceMotion && opened}
          />
          {!opened ? <Text style={styles.hint}>Tap the chest</Text> : null}
        </View>

        {opened ? (
          <Animated.View style={[styles.parchment, parchmentStyle]}>
            <View style={styles.parchmentTop} />
            <Text style={styles.parchmentTitle}>The character sheet prompt</Text>
            <Text style={styles.parchmentLead}>{SHEET_HELP}</Text>
            <ScrollView style={styles.promptBox} nestedScrollEnabled>
              <Text style={styles.promptText} selectable>
                {SHEET_PROMPT}
              </Text>
            </ScrollView>
            <Button
              label={copied ? 'Copied' : 'Copy prompt'}
              variant="primary"
              onPress={() => void copyPrompt()}
            />
            <View style={styles.parchmentBottom} />
          </Animated.View>
        ) : null}

        {opened ? (
          <View style={styles.importSection}>
            <Text style={styles.importTitle}>Paste the sheet here</Text>
            <TextInput
              value={sheetText}
              onChangeText={setSheetText}
              placeholder={'NAME: ...\nTAGLINE: ...\nARCHETYPE: ...'}
              placeholderTextColor={colors.textDim}
              multiline
              style={styles.importBox}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Button label="Read sheet" onPress={readSheet} disabled={sheetText.trim().length === 0} />

            {parsed ? (
              <View style={styles.preview}>
                <View style={styles.previewHead}>
                  <Avatar
                    avatar={{ kind: 'builtin', id: AVATAR_FOR_ARCHETYPE[parsed.persona.archetype] ?? 'mask' }}
                    size={54}
                  />
                  <View style={styles.previewNames}>
                    <Text style={styles.previewName} numberOfLines={1}>
                      {parsed.persona.name}
                    </Text>
                    <Text style={styles.previewTagline} numberOfLines={2}>
                      {parsed.persona.tagline}
                    </Text>
                  </View>
                </View>

                <View style={styles.previewMetaRow}>
                  <Text style={styles.previewChip}>{parsed.persona.archetype}</Text>
                  <Text style={styles.previewChip}>risk {parsed.persona.risk}/5</Text>
                  <Text style={styles.previewSource}>
                    {parsed.source === 'json' ? 'read as JSON' : parsed.source === 'labelled' ? 'read as a sheet' : 'empty'}
                  </Text>
                </View>

                {parsed.persona.voice ? (
                  <Text style={styles.previewVoice}>{parsed.persona.voice}</Text>
                ) : null}

                {parsed.persona.catchphrases.length > 0 ? (
                  <Text style={styles.previewLine}>
                    Catchphrases: {parsed.persona.catchphrases.join(' · ')}
                  </Text>
                ) : null}
                {parsed.persona.never.length > 0 ? (
                  <Text style={styles.previewLine}>Never: {parsed.persona.never.join(' · ')}</Text>
                ) : null}

                {parsed.missing.length > 0 ? (
                  <Text style={styles.warn}>
                    Not in the sheet, so the app filled them: {parsed.missing.join(', ')}.
                  </Text>
                ) : null}
                {parsed.notes.length > 0 ? (
                  <Text style={styles.note}>{parsed.notes.join(' ')}</Text>
                ) : null}

                <View style={styles.useRow}>
                  <Button
                    label="Use for White"
                    compact
                    variant="primary"
                    style={styles.useButton}
                    onPress={() => useFor('w')}
                  />
                  <Button
                    label="Use for Black"
                    compact
                    style={styles.useButton}
                    onPress={() => useFor('b')}
                  />
                </View>

                {applied ? (
                  <View style={styles.applied}>
                    <Text style={styles.appliedText}>{applied}</Text>
                    <Button label="Open Bot setup" compact onPress={() => router.push('/setup')} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const PARCHMENT = '#F2E6C6';
const PARCHMENT_EDGE = '#C8B489';
const INK = '#2A2418';

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  backButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  backText: { color: colors.text, fontSize: 28, lineHeight: 30 },
  title: { color: colors.gold, fontSize: 18, fontWeight: '700' },
  content: { paddingBottom: SPACING.xxl, gap: SPACING.md },
  room: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
    // The chest stands in its own dark room, in both themes.
    backgroundColor: '#0A090D',
    marginHorizontal: SPACING.md,
    borderRadius: RADIUS.lg,
  },
  glow: { position: 'absolute', top: -30, alignSelf: 'center' },
  beam: { position: 'absolute', top: -70, alignSelf: 'center' },
  mote: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFE3A6',
  },
  lidWrap: { position: 'absolute', left: 0, zIndex: 2, transformOrigin: 'bottom center' },
  mouth: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 1,
    backgroundColor: '#241705',
    borderWidth: 2,
    borderColor: '#8A5F1A',
    borderTopWidth: 3,
    borderTopColor: '#FFE9B8',
    overflow: 'hidden',
  },
  mouthGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '40%',
    backgroundColor: '#C9922F',
    opacity: 0.45,
  },
  bodyWrap: { position: 'absolute', left: 0 },
  hint: { color: colors.textDim, fontSize: 12, letterSpacing: 1, marginTop: SPACING.sm },
  parchment: {
    marginHorizontal: SPACING.md,
    backgroundColor: PARCHMENT,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: PARCHMENT_EDGE,
    padding: SPACING.md,
    gap: SPACING.sm,
    transformOrigin: 'top center',
  },
  parchmentTop: { height: 3, backgroundColor: PARCHMENT_EDGE, borderRadius: 2, opacity: 0.6 },
  parchmentBottom: { height: 3, backgroundColor: PARCHMENT_EDGE, borderRadius: 2, opacity: 0.6 },
  parchmentTitle: { color: INK, fontSize: 16, fontWeight: '700' },
  parchmentLead: { color: '#5A4F38', fontSize: 12, lineHeight: 17 },
  promptBox: {
    maxHeight: 190,
    backgroundColor: '#EDE0BE',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: PARCHMENT_EDGE,
    padding: 10,
  },
  promptText: { color: INK, fontSize: 11.5, lineHeight: 16.5, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) },
  importSection: { paddingHorizontal: SPACING.md, gap: SPACING.sm },
  importTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  importBox: {
    minHeight: 120,
    maxHeight: 220,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: RADIUS.md,
    padding: 10,
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
    textAlignVertical: 'top',
  },
  preview: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: 8,
  },
  previewHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  previewNames: { flex: 1, gap: 2 },
  previewName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  previewTagline: { color: colors.textMuted, fontSize: 12, lineHeight: 16 },
  previewMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  previewChip: {
    color: colors.goldSoft,
    fontSize: 11,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: `${colors.gold}66`,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  previewSource: { color: colors.textDim, fontSize: 11 },
  previewVoice: { color: colors.text, fontSize: 13, lineHeight: 18 },
  previewLine: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  warn: { color: colors.goldSoft, fontSize: 12, lineHeight: 17 },
  note: { color: colors.textDim, fontSize: 11, lineHeight: 16 },
  useRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: 4 },
  useButton: { flex: 1 },
  applied: { gap: 6, marginTop: 4 },
  appliedText: { color: colors.good, fontSize: 12, fontWeight: '600' },
});
