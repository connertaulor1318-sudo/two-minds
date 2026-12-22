import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import type { Bot, Side } from '../../types/bot';
import { PROVIDER_ORDER, PROVIDERS, defaultModelFor } from '../../providers';
import { hasProviderKey, removeAllKeys, removeProviderKey, saveProviderKey } from '../../providers/keys';
import {
  getMinds,
  getTableBots,
  resetMinds,
  updateMind,
} from '../../state/minds';
import { clearArchive } from '../../state/lastGame';
import { resetArchived } from '../../state/archived';
import { resetPaused } from '../../state/paused';
import { resetTournaments } from '../../state/tournaments';
import { clearHistory } from '../../state/history';
import { getSettings, updateSettings, type AppSettings } from '../../state/settings';
import { clearSavedData } from '../../state/storage';
import { useColors, useStyles } from '../../state/theme';
import type { ThemePreference } from '../../design/tokens';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { ProviderFields } from '../../components/ProviderFields';
import { ArchivePanel } from '../../components/ArchivePanel';
import { Button } from '../../ui/Button';
import { Card, Hint, SectionTitle } from '../../ui/Card';
import { Chip, Segmented } from '../../ui/Controls';
import { Dialog } from '../../ui/Overlay';
import { TextField } from '../../ui/TextField';
import { desktopFormStyle, useDesktopLayout } from '../../design/layout';
import { ScrollArea } from '../../ui/Scrollbar';
import { showToast } from '../../state/toast';

const SPEEDS = [
  { value: '1800', label: 'Slow' },
  { value: '900', label: 'Normal' },
  { value: '400', label: 'Fast' },
] as const;

const CAP_STEPS = [0, 20, 40, 60, 100, 200];

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

const ON_OFF = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
] as const;

const TALK_MODES = [
  { value: 'full', label: 'Full' },
  { value: 'moves', label: 'Moves only' },
] as const;

const SECTIONS = [
  { value: 'general', label: 'General' },
  { value: 'archive', label: 'Archive' },
] as const;

type Section = (typeof SECTIONS)[number]['value'];

export default function SettingsScreen() {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const wide = useDesktopLayout();
  const [table, setTable] = useState(() => getTableBots());
  const [settings, setLocalSettings] = useState(() => getSettings());
  const [section, setSection] = useState<Section>('general');
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmKeys, setConfirmKeys] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [defaultKeyText, setDefaultKeyText] = useState('');
  const [defaultKeySaved, setDefaultKeySaved] = useState(false);

  const refresh = useCallback(() => {
    setTable(getTableBots());
    setLocalSettings(getSettings());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const patchMind = (side: Side, patch: Partial<Bot>) => {
    const bots = getTableBots();
    if (!bots) return;
    const target = side === 'w' ? bots.white : bots.black;
    updateMind(target.id, patch);
    if (side === 'w' && getSettings().useSameAsWhite) {
      updateMind(bots.black.id, {
        provider: patch.provider ?? target.provider,
        model: patch.model ?? target.model,
        temperature: patch.temperature ?? target.temperature,
        baseUrl: patch.baseUrl ?? target.baseUrl,
      });
    }
    refresh();
  };

  const patchDefault = (patch: Partial<AppSettings>) => {
    updateSettings(patch);
    setLocalSettings(getSettings());
  };

  useEffect(() => {
    let alive = true;
    void (async () => {
      const has = await hasProviderKey(settings.defaultProvider);
      if (alive) setDefaultKeySaved(has);
    })();
    return () => {
      alive = false;
    };
  }, [settings.defaultProvider]);

  const saveDefaultKey = async () => {
    const value = defaultKeyText.trim();
    if (value.length === 0) return;
    await saveProviderKey(settings.defaultProvider, value);
    setDefaultKeyText('');
    setDefaultKeySaved(true);
  };

  const clearDefaultKey = async () => {
    await removeProviderKey(settings.defaultProvider);
    setDefaultKeySaved(false);
  };

  const toggleSame = (value: boolean) => {
    updateSettings({ useSameAsWhite: value });
    const bots = getTableBots();
    if (value && bots) {
      updateMind(bots.black.id, {
        provider: bots.white.provider,
        model: bots.white.model,
        temperature: bots.white.temperature,
        baseUrl: bots.white.baseUrl,
      });
    }
    refresh();
  };

  const resetData = async () => {
    resetMinds();
    resetArchived();
    resetPaused();
    resetTournaments();
    clearHistory();
    clearArchive();
    await clearSavedData();
    setConfirmClear(false);
    refresh();
    router.replace('/onboarding');
  };

  const removeKeys = async () => {
    await removeAllKeys(PROVIDER_ORDER);
    setConfirmKeys(false);
    setNote('All keys are removed from this device.');
    showToast('All keys are removed from this device.', 'success', 2600);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollArea contentContainerStyle={[styles.content, wide && styles.desktopContent, wide && desktopFormStyle]} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.title, wide && styles.desktopTitle]}>Settings</Text>
          <Text style={styles.subtitle}>Appearance, providers, keys and saved data.</Text>
        </View>

        <Button label="Player profile" onPress={() => router.push('/mind?id=human-player')} />
        <Segmented options={SECTIONS} value={section} onChange={setSection} />

        {section === 'archive' ? (
          <ArchivePanel />
        ) : (
          <>
        <Card>
          <SectionTitle>Appearance</SectionTitle>
          <Segmented
            options={THEMES}
            value={settings.theme}
            onChange={(theme) => {
              updateSettings({ theme });
              setLocalSettings(getSettings());
            }}
          />
          <Hint>Dark is the default. The theme changes at once, on every screen.</Hint>
          <Text style={styles.fieldLabel}>Animations</Text>
          <Segmented
            options={[
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Reduce' },
            ]}
            value={settings.reduceMotion ? 'off' : 'on'}
            onChange={(value) => {
              updateSettings({ reduceMotion: value === 'off' });
              setLocalSettings(getSettings());
            }}
          />
          <Hint>Reduce turns off slide, lift and toast animations. The app also follows the Windows reduced-motion setting.</Hint>
          <Text style={styles.fieldLabel}>Eval bar next to the board</Text>
          <Segmented
            options={ON_OFF}
            value={settings.showEvalBar ? 'on' : 'off'}
            onChange={(value) => {
              updateSettings({ showEvalBar: value === 'on' });
              setLocalSettings(getSettings());
            }}
          />
          <Hint>
            The bar is light for White and dark for Black. It shows a score like +1.2 and works
            offline, in games, Step mode, saved games, tournaments and the log replay.
          </Hint>
        </Card>

        <Card>
          <SectionTitle>Play</SectionTitle>
          <Text style={styles.fieldLabel}>Speed between moves</Text>
          <Segmented
            options={SPEEDS}
            value={String(settings.speedMs) as '1800' | '900' | '400'}
            onChange={(value) => {
              updateSettings({ speedMs: Number(value) });
              setLocalSettings(getSettings());
            }}
          />
          <Text style={styles.fieldLabel}>Cost cap: pause after this many model calls</Text>
          <View style={styles.chips}>
            {CAP_STEPS.map((cap) => (
              <Chip
                key={cap}
                label={cap === 0 ? 'No cap' : `${cap} calls`}
                active={settings.costCap === cap}
                onPress={() => {
                  updateSettings({ costCap: cap });
                  setLocalSettings(getSettings());
                }}
                small
              />
            ))}
          </View>
          <Hint>
            {settings.costCap === 0
              ? 'No cap. The game runs until it ends.'
              : `The game pauses at ${settings.costCap} calls and asks before it continues.`}
          </Hint>
          <Text style={styles.fieldLabel}>Conversation</Text>
          <Segmented
            options={TALK_MODES}
            value={settings.talkMode}
            onChange={(value) => {
              updateSettings({ talkMode: value });
              setLocalSettings(getSettings());
            }}
          />
          <Hint>
            Full adds a short opening before the first move and a closing after the game. Moves
            only keeps the talk on moves. This applies to new games.
          </Hint>
          <Text style={styles.fieldLabel}>Minds update their own profiles after games</Text>
          <Segmented
            options={ON_OFF}
            value={settings.profileUpdates ? 'on' : 'off'}
            onChange={(value) => {
              updateSettings({ profileUpdates: value === 'on' });
              setLocalSettings(getSettings());
            }}
          />
          <Hint>
            After a table game each mind can add a line to its own profile. In a tournament, only
            the champion does. With Mock or no key this is free and stays on the phone.
          </Hint>
        </Card>

        <Card>
          <SectionTitle>White mind · {table ? table.white.persona.name : 'not set'}</SectionTitle>
          {table ? (
            <ProviderFields bot={table.white} onPatch={(patch) => patchMind('w', patch)} />
          ) : (
            <Hint>Set a mind on White from the Minds tab.</Hint>
          )}
        </Card>

        <View style={styles.sameRow}>
          <Text style={styles.sameLabel}>Black uses the same provider, model and temperature</Text>
          <Switch
            value={settings.useSameAsWhite}
            onValueChange={toggleSame}
            trackColor={{ false: colors.lineStrong, true: colors.accent }}
            thumbColor={colors.surface}
          />
        </View>

        <Card>
          <SectionTitle>Black mind · {table ? table.black.persona.name : 'not set'}</SectionTitle>
          {table ? (
            <>
              <ProviderFields
                bot={table.black}
                onPatch={(patch) => patchMind('b', patch)}
                keySlot="b"
                disabled={settings.useSameAsWhite}
              />
              {settings.useSameAsWhite ? (
                <Hint>Black follows White. Turn the switch off to set Black on its own.</Hint>
              ) : null}
            </>
          ) : (
            <Hint>Set a mind on Black from the Minds tab.</Hint>
          )}
        </Card>

        <Card>
          <SectionTitle>Default model</SectionTitle>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Use one model for every character</Text>
            <Switch
              value={settings.useDefaultModel}
              onValueChange={(value) => patchDefault({ useDefaultModel: value })}
              trackColor={{ false: colors.lineStrong, true: colors.accent }}
              thumbColor={colors.surface}
            />
          </View>
          <Hint>
            When on, every character uses this provider and model in games, old and new.
            Each character keeps its own model for when this is off.
          </Hint>
          {settings.useDefaultModel ? (
            <>
              <Text style={styles.fieldLabel}>Provider</Text>
              <View style={styles.chips}>
                {PROVIDER_ORDER.map((provider) => (
                  <Chip
                    key={provider}
                    label={PROVIDERS[provider].label}
                    active={settings.defaultProvider === provider}
                    onPress={() =>
                      patchDefault({
                        defaultProvider: provider,
                        defaultModel: defaultModelFor(provider),
                        defaultBaseUrl: provider === 'custom' ? settings.defaultBaseUrl : undefined,
                      })
                    }
                    small
                  />
                ))}
              </View>
              {settings.defaultProvider === 'custom' ? (
                <TextField
                  label="Base URL"
                  value={settings.defaultBaseUrl ?? ''}
                  onChangeText={(text) => patchDefault({ defaultBaseUrl: text.trim() })}
                  placeholder="https://my-gateway.example/v1"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              ) : null}
              <TextField
                label="Model"
                value={settings.defaultModel}
                onChangeText={(text) => patchDefault({ defaultModel: text })}
                placeholder={settings.defaultProvider === 'mock' ? 'mock-1' : 'model id'}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {PROVIDERS[settings.defaultProvider].models.length > 0 ? (
                <View style={styles.chips}>
                  {PROVIDERS[settings.defaultProvider].models.map((model) => (
                    <Chip
                      key={model}
                      label={model}
                      active={settings.defaultModel === model}
                      onPress={() => patchDefault({ defaultModel: model })}
                      small
                    />
                  ))}
                </View>
              ) : null}
              {settings.defaultProvider !== 'mock' ? (
                <View style={styles.keyBlock}>
                  <TextField
                    label="Key"
                    value={defaultKeyText}
                    onChangeText={setDefaultKeyText}
                    placeholder={defaultKeySaved ? 'Saved' : 'Paste a key here'}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <View style={styles.keyRow}>
                    <Button
                      label="Save key"
                      size="sm"
                      onPress={() => void saveDefaultKey()}
                      disabled={defaultKeyText.trim().length === 0}
                      style={styles.flex}
                    />
                    {defaultKeySaved ? (
                      <Button label="Remove key" size="sm" variant="quiet" onPress={() => void clearDefaultKey()} />
                    ) : null}
                  </View>
                  <Text style={styles.keyState}>
                    {defaultKeySaved
                      ? 'Key saved on this device.'
                      : 'No key saved for this provider yet.'}
                  </Text>
                </View>
              ) : null}
              <Hint>The key is shared by every character and stays on this device.</Hint>
            </>
          ) : null}
        </Card>

        <Card>
          <SectionTitle>Data</SectionTitle>
          <Hint>
            {getMinds().length} {getMinds().length === 1 ? 'mind' : 'minds'} saved on this device.
            Clearing removes the minds, the archive, the table, the last game, ongoing games,
            tournaments and history. Settings and keys stay.
          </Hint>
          <Button label="Clear saved minds and games" onPress={() => setConfirmClear(true)} />
          <Button
            label="Remove all keys from this device"
            variant="danger"
            onPress={() => setConfirmKeys(true)}
          />
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </Card>

        <Card>
          <SectionTitle>About</SectionTitle>
          <Text style={styles.aboutLine}>Two Minds {Constants.expoConfig?.version ?? '3.3.0'}</Text>
          <Text style={styles.aboutText}>
            Two AI minds play each other on one board. They talk before, during and after the game,
            and both can misplay when their mood turns. Host tournaments for 3 to 8 minds, pause
            and resume games, and watch Elo change. This app does not scrape or automate any chess
            site.
          </Text>
          <Text style={styles.aboutText}>
            Chess pieces use the cburnett set by Colin M. L. Burnett (CC BY-SA 3.0 / GPLv2+), the
            open set used by Lichess. Chess rules come from chess.js.
          </Text>
          <Text style={styles.aboutText}>
            API keys are pasted in the app only. They stay in the phone secure storage and never
            appear in the game log or a saved mind.
          </Text>
        </Card>
          </>
        )}
      </ScrollArea>

      <Dialog
        visible={confirmClear}
        title="Clear saved minds and games?"
        onClose={() => setConfirmClear(false)}
      >
        <Text style={styles.dialogText}>
          This deletes every mind, the two table slots, the last game, ongoing games, tournaments
          and history on this device. Your keys and settings stay. You will start again with two
          new minds.
        </Text>
        <View style={styles.dialogButtons}>
          <Button label="Yes, clear it" variant="danger" onPress={() => void resetData()} style={styles.flex} />
          <Button label="Keep my data" onPress={() => setConfirmClear(false)} style={styles.flex} />
        </View>
      </Dialog>

      <Dialog
        visible={confirmKeys}
        title="Remove all keys?"
        onClose={() => setConfirmKeys(false)}
      >
        <Text style={styles.dialogText}>
          This deletes every API key saved on this device. The minds and the last game stay.
        </Text>
        <View style={styles.dialogButtons}>
          <Button label="Remove keys" variant="danger" onPress={() => void removeKeys()} style={styles.flex} />
          <Button label="Keep them" onPress={() => setConfirmKeys(false)} style={styles.flex} />
        </View>
      </Dialog>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.huge },
    desktopContent: { paddingHorizontal: 28, paddingTop: S.xl, paddingBottom: S.giant, gap: S.lg },
    header: { marginTop: S.sm, gap: 4 },
    title: { ...TYPE.display, color: colors.text },
    desktopTitle: { ...TYPE.title, fontSize: 34, lineHeight: 40, fontWeight: '900', letterSpacing: -0.9 },
    subtitle: { ...TYPE.body, color: colors.textMuted },
    fieldLabel: { ...TYPE.label, color: colors.textMuted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    sameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      padding: S.lg,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    sameLabel: { ...TYPE.label, color: colors.text, flex: 1 },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
    switchLabel: { ...TYPE.label, color: colors.text, flex: 1 },
    keyBlock: { gap: S.sm },
    keyRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
    keyState: { ...TYPE.caption, color: colors.textMuted },
    note: { ...TYPE.caption, color: colors.success },
    aboutLine: { ...TYPE.bodyStrong, color: colors.text },
    aboutText: { ...TYPE.caption, color: colors.textMuted, lineHeight: 17 },
    dialogText: { ...TYPE.body, color: colors.textMuted },
    dialogButtons: { flexDirection: 'row', gap: S.sm, marginTop: S.xs },
    flex: { flex: 1 },
  });
