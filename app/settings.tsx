import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { Bot, ProviderId, Side } from '../src/types/bot';
import {
  PROVIDER_ORDER,
  PROVIDERS,
  buildClient,
  defaultModelFor,
  keysAreLocalOnly,
  loadProviderKey,
  providerLabel,
  removeProviderKey,
  saveProviderKey,
} from '../src/providers';
import { hasSideKey, hasProviderKey, removeAllKeys } from '../src/providers/keys';
import { botForSide, getBotsState, resetBots, updateBot } from '../src/state/bots';
import { getSettings, updateSettings } from '../src/state/settings';
import { getPresets, setPresets } from '../src/state/presets';
import { clearArchive } from '../src/state/lastGame';
import { clearSavedData } from '../src/state/storage';
import { useColors, useStyles } from '../src/state/theme';
import { Avatar } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { RADIUS, SPACING, type Palette, type ThemeMode } from '../src/theme';

const SPEEDS = [
  { label: 'Slow', ms: 1800 },
  { label: 'Normal', ms: 900 },
  { label: 'Fast', ms: 400 },
];

const CAP_STEPS = [0, 20, 40, 60, 100, 200];

interface SectionProps {
  bot: Bot;
  side: Side;
  onPatch: (patch: Partial<Bot>) => void;
  disabled?: boolean;
}

function IntegrationSection({ bot, side, onPatch, disabled = false }: SectionProps) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const slot: Side | undefined = side === 'b' ? 'b' : undefined;
  const [keyText, setKeyText] = useState('');
  const [keyState, setKeyState] = useState<'saved' | 'none'>('none');
  const [test, setTest] = useState<{ running: boolean; message?: string; ok?: boolean }>({
    running: false,
  });

  useEffect(() => {
    let alive = true;
    void (async () => {
      const has = side === 'b' ? await hasSideKey(bot.provider, 'b') : await hasProviderKey(bot.provider);
      if (alive) setKeyState(has ? 'saved' : 'none');
    })();
    return () => {
      alive = false;
    };
  }, [bot.provider, side]);

  const info = PROVIDERS[bot.provider];
  const isMock = bot.provider === 'mock';

  const chooseProvider = (provider: ProviderId) => {
    onPatch({
      provider,
      model: defaultModelFor(provider),
      baseUrl: provider === 'custom' ? bot.baseUrl : undefined,
    });
    setTest({ running: false });
  };

  const saveKey = async () => {
    const value = keyText.trim();
    if (value.length === 0) return;
    await saveProviderKey(bot.provider, value, slot);
    setKeyText('');
    setKeyState('saved');
  };

  const clearKey = async () => {
    await removeProviderKey(bot.provider, slot);
    setKeyState('none');
  };

  const runTest = async () => {
    setTest({ running: true });
    if (isMock) {
      setTest({ running: false, ok: true, message: 'The offline provider is ready. No key needed.' });
      return;
    }
    if (bot.model.trim().length === 0) {
      setTest({ running: false, ok: false, message: 'Add a model id first.' });
      return;
    }
    const key = await loadProviderKey(bot.provider, slot);
    if (!key) {
      setTest({ running: false, ok: false, message: 'Add a key in Integrations.' });
      return;
    }
    const client = buildClient({
      provider: bot.provider,
      model: bot.model,
      temperature: bot.temperature,
      apiKey: key,
      baseUrl: bot.baseUrl,
    });
    const result = await client.testConnection();
    setTest({ running: false, ok: result.ok, message: result.message });
  };

  return (
    <View style={[styles.section, disabled && styles.sectionDisabled]}>
      <View style={styles.sectionHead}>
        <Avatar avatar={bot.avatar} size={30} />
        <Text style={styles.sectionTitle}>{side === 'w' ? 'WHITE' : 'BLACK'}</Text>
        <Text style={styles.sectionBot} numberOfLines={1}>
          {bot.persona.name}
        </Text>
      </View>

      <Text style={styles.label}>Provider</Text>
      <View style={styles.chipWrap}>
        {PROVIDER_ORDER.map((provider) => {
          const active = bot.provider === provider;
          return (
            <Pressable
              key={provider}
              onPress={() => chooseProvider(provider)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {providerLabel(provider)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {bot.provider === 'custom' ? (
        <>
          <Text style={styles.label}>Base URL</Text>
          <TextInput
            value={bot.baseUrl ?? ''}
            onChangeText={(text) => onPatch({ baseUrl: text.trim() })}
            placeholder="https://my-gateway.example/v1"
            placeholderTextColor={colors.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
        </>
      ) : null}

      <Text style={styles.label}>Model</Text>
      <TextInput
        value={bot.model}
        onChangeText={(text) => onPatch({ model: text })}
        placeholder={isMock ? 'mock-1' : 'model id'}
        placeholderTextColor={colors.textDim}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />
      {info.models.length > 0 ? (
        <View style={styles.chipWrap}>
          {info.models.map((model) => {
            const active = bot.model === model;
            return (
              <Pressable
                key={model}
                onPress={() => onPatch({ model })}
                style={[styles.chip, styles.chipSmall, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{model}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={styles.tempRow}>
        <Text style={styles.label}>Temperature</Text>
        <View style={styles.tempButtons}>
          <Pressable
            onPress={() => onPatch({ temperature: Math.max(0, Number((bot.temperature - 0.05).toFixed(2))) })}
            style={styles.stepButton}
          >
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.tempValue}>{bot.temperature.toFixed(2)}</Text>
          <Pressable
            onPress={() =>
              onPatch({ temperature: Math.min(1.2, Number((bot.temperature + 0.05).toFixed(2))) })
            }
            style={styles.stepButton}
          >
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
      </View>

      {!isMock ? (
        <>
          <Text style={styles.label}>
            {side === 'w' ? 'Key for both sides' : 'Key for Black only (optional)'}
          </Text>
          <View style={styles.keyRow}>
            <TextInput
              value={keyText}
              onChangeText={setKeyText}
              placeholder={keyState === 'saved' ? 'Saved' : 'Paste a key'}
              placeholderTextColor={colors.textDim}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, styles.keyInput]}
            />
            <Button label="Save" compact onPress={() => void saveKey()} disabled={keyText.trim().length === 0} />
          </View>
          <View style={styles.keyMeta}>
            <Text style={styles.keyState}>
              {keyState === 'saved'
                ? side === 'w'
                  ? 'Key saved on this device.'
                  : 'Own key saved on this device.'
                : side === 'w'
                  ? 'No key saved for this provider.'
                  : 'No own key. The shared key is used.'}
            </Text>
            {keyState === 'saved' ? (
              <Button label="Remove key" variant="quiet" compact onPress={() => void clearKey()} />
            ) : null}
          </View>
        </>
      ) : null}

      <View style={styles.testRow}>
        <Button
          label={test.running ? 'Testing…' : 'Test connection'}
          compact
          onPress={() => void runTest()}
          disabled={test.running}
        />
        {test.message ? (
          <Text style={[styles.testMessage, test.ok ? styles.testOk : styles.testBad]}>
            {test.message}
          </Text>
        ) : null}
      </View>

      <Text style={styles.note}>{info.keyNote}</Text>
    </View>
  );
}

export default function SettingsScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const [bots, setBots] = useState(() => getBotsState());
  const [settings, setLocalSettings] = useState(() => getSettings());
  const [sameAsWhite, setSameAsWhite] = useState(() => getSettings().useSameAsWhite);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dataNote, setDataNote] = useState<string | null>(null);

  const patch = (side: Side, next: Partial<Bot>) => {
    updateBot(side, next);
    setBots(getBotsState());
  };

  const toggleSame = (value: boolean) => {
    updateSettings({ useSameAsWhite: value });
    setSameAsWhite(value);
    setLocalSettings(getSettings());
    if (value) {
      const white = getBotsState().white;
      patch('b', {
        provider: white.provider,
        model: white.model,
        temperature: white.temperature,
        baseUrl: white.baseUrl,
      });
    }
  };

  const setSpeed = (ms: number) => {
    updateSettings({ speedMs: ms });
    setLocalSettings(getSettings());
  };

  const setCap = (cap: number) => {
    updateSettings({ costCap: cap });
    setLocalSettings(getSettings());
  };

  const setTheme = (theme: ThemeMode) => {
    updateSettings({ theme });
    setLocalSettings(getSettings());
  };

  const resetData = async () => {
    resetBots();
    setPresets([]);
    clearArchive();
    await clearSavedData();
    setBots(getBotsState());
    setConfirmReset(false);
    setDataNote('Saved bots, presets and the last game are cleared. Your keys are still here.');
  };

  const removeKeys = async () => {
    await removeAllKeys(PROVIDER_ORDER);
    setDataNote('All keys are removed from this device.');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>
        Each side can use its own provider and model. A key is kept on this device only, and it never
        appears in the game log or in a saved bot.
      </Text>
      <Text style={styles.storageNote}>
        {keysAreLocalOnly
          ? 'On the web, keys are kept in this browser local storage. That is not secure.'
          : 'On the phone, keys are kept in the system secure storage.'}
      </Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>THE GAME</Text>
        <Text style={styles.label}>Speed, the pause between moves</Text>
        <View style={styles.chipWrap}>
          {SPEEDS.map((speed) => {
            const active = settings.speedMs === speed.ms;
            return (
              <Pressable
                key={speed.ms}
                onPress={() => setSpeed(speed.ms)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{speed.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>COST GUARD</Text>
        <Text style={styles.label}>
          Pause the game after this many model calls. Every call can cost money on a paid provider.
        </Text>
        <View style={styles.chipWrap}>
          {CAP_STEPS.map((cap) => {
            const active = settings.costCap === cap;
            return (
              <Pressable
                key={cap}
                onPress={() => setCap(cap)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cap === 0 ? 'No cap' : `${cap} calls`}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>
          {settings.costCap === 0
            ? 'No cap. The game runs until it ends.'
            : `The game pauses at ${settings.costCap} calls and asks before it continues.`}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>APPEARANCE</Text>
        <View style={styles.chipWrap}>
          {(['dark', 'light'] as ThemeMode[]).map((mode) => {
            const active = settings.theme === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => setTheme(mode)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {mode === 'dark' ? 'Dark' : 'Light'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>The theme changes at once, on every screen.</Text>
      </View>

      <IntegrationSection bot={botForSide(bots, 'w')} side="w" onPatch={(next) => patch('w', next)} />

      <View style={styles.sameRow}>
        <Text style={styles.sameLabel}>Black uses the same provider, model and temperature</Text>
        <Switch
          value={sameAsWhite}
          onValueChange={toggleSame}
          trackColor={{ false: colors.line, true: `${colors.gold}88` }}
          thumbColor={sameAsWhite ? colors.gold : colors.textMuted}
        />
      </View>

      <IntegrationSection
        bot={botForSide(bots, 'b')}
        side="b"
        onPatch={(next) => patch('b', next)}
        disabled={sameAsWhite}
      />

      {sameAsWhite ? (
        <Text style={styles.note}>Black follows White. Turn the switch off to set Black on its own.</Text>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>DATA</Text>
        <Text style={styles.label}>
          Bots, presets and the last game are saved on this device. {getPresets().length} presets are
          saved now.
        </Text>

        {confirmReset ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmText}>
              This puts the demo pair back and deletes every saved preset and the last game. Your keys
              stay.
            </Text>
            <View style={styles.confirmButtons}>
              <Button label="Yes, clear it" variant="danger" compact onPress={() => void resetData()} />
              <Button label="Keep my data" compact onPress={() => setConfirmReset(false)} />
            </View>
          </View>
        ) : (
          <Button label="Clear saved bots, presets and last game" compact onPress={() => setConfirmReset(true)} />
        )}

        <Button
          label="Remove all keys from this device"
          compact
          variant="quiet"
          onPress={() => void removeKeys()}
        />
        <Text style={styles.note}>Keys stay unless you press that button.</Text>
        {dataNote ? <Text style={styles.dataNote}>{dataNote}</Text> : null}
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xxl },
    intro: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
    storageNote: { color: colors.textDim, fontSize: 11, lineHeight: 16 },
    section: {
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: 8,
    },
    sectionDisabled: { opacity: 0.5 },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    sectionTitle: { color: colors.gold, fontSize: 11, letterSpacing: 2, fontWeight: '700' },
    sectionBot: { color: colors.textMuted, fontSize: 12, flex: 1 },
    label: { color: colors.textDim, fontSize: 11, marginTop: 4, lineHeight: 16 },
    input: {
      backgroundColor: colors.bgSoft,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: RADIUS.md,
      paddingHorizontal: 10,
      paddingVertical: 9,
      color: colors.text,
      fontSize: 14,
    },
    keyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    keyInput: { flex: 1 },
    keyMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    keyState: { color: colors.textDim, fontSize: 11, flex: 1 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.bgSoft,
    },
    chipSmall: { paddingHorizontal: 8, paddingVertical: 4 },
    chipActive: { borderColor: colors.gold, backgroundColor: `${colors.gold}22` },
    chipText: { color: colors.textMuted, fontSize: 12 },
    chipTextActive: { color: colors.goldSoft, fontWeight: '700' },
    tempRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
    tempButtons: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    stepButton: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepText: { color: colors.text, fontSize: 16, lineHeight: 18 },
    tempValue: { color: colors.text, fontSize: 13, fontWeight: '600', minWidth: 40, textAlign: 'center' },
    testRow: { gap: 6, marginTop: 4, alignItems: 'flex-start' },
    testMessage: { fontSize: 12, lineHeight: 17 },
    testOk: { color: colors.good },
    testBad: { color: colors.danger },
    note: { color: colors.textDim, fontSize: 11, lineHeight: 16 },
    dataNote: { color: colors.good, fontSize: 12, lineHeight: 17 },
    sameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bgSoft,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.line,
      padding: SPACING.md,
    },
    sameLabel: { color: colors.textMuted, fontSize: 13, flex: 1, lineHeight: 18 },
    confirmBox: {
      backgroundColor: colors.bgSoft,
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      gap: 8,
    },
    confirmText: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
    confirmButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  });
