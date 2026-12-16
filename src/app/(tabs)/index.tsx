import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import type { Bot, Side } from '../../types/bot';
import { sideLabel } from '../../types/bot';
import { DIFFICULTY_LABELS } from '../../logic/difficulty';
import {
  getMinds,
  getTableBots,
  getTableSlots,
  setSlot,
  swapSlots,
} from '../../state/minds';
import { getArchive } from '../../state/lastGame';
import { getSettings, updateSettings } from '../../state/settings';
import { useColors, useStyles } from '../../state/theme';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Monogram } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Segmented, SideTag } from '../../ui/Controls';
import { Sheet } from '../../ui/Overlay';
import { Icon } from '../../ui/Icons';
import { logTitle } from '../../logic/gameLog';

const SPEEDS = [
  { value: '1800', label: 'Slow' },
  { value: '900', label: 'Normal' },
  { value: '400', label: 'Fast' },
] as const;

function MindSlot({
  side,
  mind,
  onPress,
}: {
  side: Side;
  mind: Bot | null;
  onPress: () => void;
}) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Change the ${sideLabel(side)} mind`}
      style={({ pressed }) => [styles.slot, pressed && { opacity: 0.8 }]}
    >
      <SideTag side={side} small />
      {mind ? (
        <>
          <Monogram avatar={mind.avatar} name={mind.persona.name} size={60} />
          <Text style={styles.slotName} numberOfLines={1}>
            {mind.persona.name}
          </Text>
          <Text style={styles.slotMeta} numberOfLines={1}>
            {DIFFICULTY_LABELS[mind.difficulty.preset]} · risk {mind.persona.risk}
          </Text>
        </>
      ) : (
        <>
          <View style={styles.slotEmpty}>
            <Icon name="plus" size={22} color={colors.textFaint} />
          </View>
          <Text style={styles.slotName}>Pick a mind</Text>
          <Text style={styles.slotMeta}>Tap to choose</Text>
        </>
      )}
    </Pressable>
  );
}

export default function TableScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const [minds, setMinds] = useState<Bot[]>(() => getMinds());
  const [slots, setSlots] = useState(() => getTableSlots());
  const [archive, setArchive] = useState(() => getArchive());
  const [speed, setSpeed] = useState(() => String(getSettings().speedMs));
  const [picker, setPicker] = useState<Side | null>(null);
  const [navigated, setNavigated] = useState(false);

  const refresh = useCallback(() => {
    setMinds(getMinds());
    setSlots(getTableSlots());
    setArchive(getArchive());
    setSpeed(String(getSettings().speedMs));
  }, []);

  const tableBots = getTableBots();
  const ready = Boolean(tableBots);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // A fresh install, or a cleared library: ask for the two minds first.
  if (!ready && !navigated) {
    setNavigated(true);
    router.replace('/onboarding');
    return <View style={styles.safe} />;
  }

  const whiteMind = minds.find((mind) => mind.id === slots.white) ?? null;
  const blackMind = minds.find((mind) => mind.id === slots.black) ?? null;

  const choose = (mind: Bot) => {
    if (!picker) return;
    setSlot(picker, mind.id);
    setPicker(null);
    refresh();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.wordmark}>Two Minds</Text>
          <Text style={styles.subtitle}>Two minds. One board.</Text>
        </View>

        <Card>
          <SectionTitle>On the table</SectionTitle>
          <View style={styles.slotRow}>
            <MindSlot side="w" mind={whiteMind} onPress={() => setPicker('w')} />
            <Text style={styles.vs}>vs</Text>
            <MindSlot side="b" mind={blackMind} onPress={() => setPicker('b')} />
          </View>
          <View style={styles.heroActions}>
            <Button
              label="Swap sides"
              icon="swap"
              size="sm"
              variant="quiet"
              onPress={() => {
                swapSlots();
                refresh();
              }}
            />
            <Button
              label="Edit minds"
              icon="edit"
              size="sm"
              variant="quiet"
              onPress={() => router.push('/minds')}
            />
          </View>
        </Card>

        <Button
          label="Start game"
          icon="play"
          variant="primary"
          onPress={() => router.push('/game')}
        />

        <Card>
          <SectionTitle>Speed between moves</SectionTitle>
          <Segmented
            options={SPEEDS}
            value={speed as '1800' | '900' | '400'}
            onChange={(value) => {
              updateSettings({ speedMs: Number(value) });
              setSpeed(value);
            }}
          />
        </Card>

        {archive ? (
          <Card>
            <SectionTitle>Last game</SectionTitle>
            <Text style={styles.lastTitle} numberOfLines={1}>
              {logTitle(archive)}
            </Text>
            <Text style={styles.lastResult}>{archive.result ?? 'In progress'}</Text>
            <View style={styles.lastFoot}>
              <Text style={styles.lastMeta}>
                {archive.moves.length} {archive.moves.length === 1 ? 'move' : 'moves'}
              </Text>
              <Button
                label="Open log"
                icon="log"
                size="sm"
                variant="quiet"
                onPress={() => router.push('/log')}
              />
            </View>
          </Card>
        ) : (
          <Hint>
            Both minds play offline on the Mock provider until you add a key in Settings →
            White mind. No key is needed to watch a game.
          </Hint>
        )}
      </ScrollView>

      <Sheet
        visible={picker !== null}
        title={picker === 'w' ? 'White mind' : 'Black mind'}
        onClose={() => setPicker(null)}
      >
        {minds.length === 0 ? (
          <Hint>No minds yet. Create one in the Minds tab.</Hint>
        ) : (
          minds.map((mind) => {
            const active = picker === 'w' ? slots.white === mind.id : slots.black === mind.id;
            return (
              <Pressable
                key={mind.id}
                onPress={() => choose(mind)}
                style={({ pressed }) => [styles.pickRow, active && styles.pickRowActive, pressed && { opacity: 0.8 }]}
              >
                <Monogram avatar={mind.avatar} name={mind.persona.name} size={40} />
                <View style={styles.pickBody}>
                  <Text style={styles.pickName} numberOfLines={1}>
                    {mind.persona.name}
                  </Text>
                  <Text style={styles.pickMeta} numberOfLines={1}>
                    {DIFFICULTY_LABELS[mind.difficulty.preset]} · risk {mind.persona.risk}
                  </Text>
                </View>
                {active ? <Icon name="check" size={20} color={colors.accent} /> : null}
              </Pressable>
            );
          })
        )}
      </Sheet>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: S.lg, gap: S.lg, paddingBottom: S.huge },
    header: { gap: 4, marginTop: S.sm },
    wordmark: { ...TYPE.display, color: colors.text },
    subtitle: { ...TYPE.body, color: colors.textMuted },
    slotRow: { flexDirection: 'row', alignItems: 'stretch', gap: S.sm },
    slot: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      paddingVertical: S.md,
      paddingHorizontal: S.sm,
      borderRadius: R.md,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.line,
    },
    slotEmpty: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slotName: { ...TYPE.bodyStrong, color: colors.text, fontSize: 14, marginTop: 2 },
    slotMeta: { ...TYPE.caption, color: colors.textMuted, fontSize: 11 },
    vs: { ...TYPE.caption, color: colors.textFaint, alignSelf: 'center', fontWeight: '800', letterSpacing: 1 },
    heroActions: { flexDirection: 'row', justifyContent: 'space-between', gap: S.sm },
    lastTitle: { ...TYPE.headline, color: colors.text },
    lastResult: { ...TYPE.body, color: colors.accent },
    lastFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    lastMeta: { ...TYPE.caption, color: colors.textMuted },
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
  });
