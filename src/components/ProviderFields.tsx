import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Bot, ProviderId, Side } from '../types/bot';
import {
  PROVIDER_ORDER,
  PROVIDERS,
  buildClient,
  defaultModelFor,
  hasProviderKey,
  keysAreLocalOnly,
  loadProviderKey,
  providerLabel,
  removeProviderKey,
  saveProviderKey,
} from '../providers';
import { isDesktopApp } from '../state/desktop';
import { useColors, useStyles } from '../state/theme';
import { S, TYPE, type Palette } from '../design/tokens';
import { Button } from '../ui/Button';
import { Chip, Stepper } from '../ui/Controls';
import { TextField } from '../ui/TextField';
import { Hint } from '../ui/Card';

interface Props {
  bot: Bot;
  onPatch: (patch: Partial<Bot>) => void;
  /** Undefined uses the shared key for this provider. 'b' uses a Black-only key. */
  keySlot?: Side;
  disabled?: boolean;
}

/**
 * Provider, model, temperature and key fields for one mind.
 * Used by the mind editor and by the White mind and Black mind cards in Settings.
 */
export function ProviderFields({ bot, onPatch, keySlot, disabled = false }: Props) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [keyText, setKeyText] = useState('');
  const [keyState, setKeyState] = useState<'saved' | 'none'>('none');
  const [test, setTest] = useState<{ running: boolean; message?: string; ok?: boolean }>({
    running: false,
  });
  const testRun = useRef(0);

  useEffect(
    () => () => {
      testRun.current += 1;
    },
    [],
  );

  useEffect(() => {
    let alive = true;
    void (async () => {
      const has = await hasProviderKey(bot.provider, keySlot);
      if (alive) setKeyState(has ? 'saved' : 'none');
    })();
    return () => {
      alive = false;
    };
  }, [bot.provider, keySlot]);

  const info = PROVIDERS[bot.provider];
  const isMock = bot.provider === 'mock';

  const chooseProvider = (provider: ProviderId) => {
    if (provider === bot.provider) return;
    testRun.current += 1;
    setKeyText('');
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
    await saveProviderKey(bot.provider, value, keySlot);
    setKeyText('');
    setKeyState('saved');
  };

  const clearKey = async () => {
    await removeProviderKey(bot.provider, keySlot);
    setKeyState('none');
  };

  const runTest = async () => {
    const run = testRun.current + 1;
    testRun.current = run;
    const finish = (next: { running: boolean; message?: string; ok?: boolean }) => {
      if (testRun.current === run) setTest(next);
    };
    setTest({ running: true });
    if (isMock) {
      finish({ running: false, ok: true, message: 'The offline provider is ready. No key needed.' });
      return;
    }
    if (bot.model.trim().length === 0) {
      finish({ running: false, ok: false, message: 'Add a model id first.' });
      return;
    }
    if (bot.provider === 'custom' && (bot.baseUrl ?? '').trim().length === 0) {
      finish({ running: false, ok: false, message: 'Add a base URL first.' });
      return;
    }
    const key = await loadProviderKey(bot.provider, keySlot).catch(() => null);
    if (!key) {
      finish({ running: false, ok: false, message: 'Add a key first.' });
      return;
    }
    try {
      const client = buildClient({
        provider: bot.provider,
        model: bot.model,
        temperature: bot.temperature,
        apiKey: key,
        baseUrl: bot.baseUrl,
      });
      const result = await client.testConnection();
      finish({ running: false, ok: result.ok, message: result.message });
    } catch {
      finish({ running: false, ok: false, message: 'The request could not be sent.' });
    }
  };

  return (
    <View style={[styles.wrap, disabled && { opacity: 0.5 }]}>
      <Text style={styles.groupLabel}>Provider</Text>
      <View style={styles.chips}>
        {PROVIDER_ORDER.map((provider) => (
          <Chip
            key={provider}
            label={providerLabel(provider)}
            active={bot.provider === provider}
            onPress={disabled ? undefined : () => chooseProvider(provider)}
            small
          />
        ))}
      </View>

      {bot.provider === 'custom' ? (
        <TextField
          label="Base URL"
          value={bot.baseUrl ?? ''}
          onChangeText={(text) => onPatch({ baseUrl: text.trim() })}
          placeholder="https://my-gateway.example/v1"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
        />
      ) : null}

      <TextField
        label="Model"
        value={bot.model}
        onChangeText={(text) => onPatch({ model: text })}
        placeholder={isMock ? 'mock-1' : 'model id'}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
      />
      {info.models.length > 0 ? (
        <View style={styles.chips}>
          {info.models.map((model) => (
            <Chip
              key={model}
              label={model}
              active={bot.model === model}
              onPress={disabled ? undefined : () => onPatch({ model })}
              small
            />
          ))}
        </View>
      ) : null}

      <Stepper
        label="Temperature"
        text={bot.temperature.toFixed(2)}
        canDecrease={!disabled && bot.temperature > 0}
        canIncrease={!disabled && bot.temperature < 1.2}
        onDecrease={() => onPatch({ temperature: Math.max(0, Number((bot.temperature - 0.05).toFixed(2))) })}
        onIncrease={() => onPatch({ temperature: Math.min(1.2, Number((bot.temperature + 0.05).toFixed(2))) })}
      />

      {!isMock ? (
        <View style={styles.keyBlock}>
          <TextField
            label={keySlot === 'b' ? 'Key for Black only (optional)' : 'Key'}
            value={keyText}
            onChangeText={setKeyText}
            placeholder={keyState === 'saved' ? 'Saved' : 'Paste a key here'}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!disabled}
          />
          <View style={styles.keyRow}>
            <Button
              label="Save key"
              size="sm"
              onPress={() => void saveKey()}
              disabled={disabled || keyText.trim().length === 0}
              style={styles.flex}
            />
            {keyState === 'saved' ? (
              <Button label="Remove key" size="sm" variant="quiet" onPress={() => void clearKey()} />
            ) : null}
          </View>
          <Text style={styles.keyState}>
            {keyState === 'saved'
              ? keySlot === 'b'
                ? 'Own key saved on this device.'
                : 'Key saved on this device.'
              : keySlot === 'b'
                ? 'No own key. The shared key is used.'
                : 'No key saved for this provider yet.'}
          </Text>
          <Hint>
            {isDesktopApp()
              ? 'Keys are kept in this app on this PC and are never written to the game log or a saved mind.'
              : keysAreLocalOnly
                ? 'On the web, keys are kept in this browser. That is not secure.'
                : 'Keys live in the phone secure storage and are never written to the game log or a saved mind.'}
          </Hint>
        </View>
      ) : null}

      <View style={styles.testRow}>
        <Button
          label={test.running ? 'Testing…' : 'Test connection'}
          size="sm"
          onPress={() => void runTest()}
          disabled={test.running || disabled}
        />
        {test.message ? (
          <Text style={[styles.testMessage, { color: test.ok ? colors.success : colors.danger }]}>
            {test.message}
          </Text>
        ) : null}
      </View>
      <Text style={styles.note}>{info.keyNote}</Text>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: S.md },
    groupLabel: {
      ...TYPE.caption,
      color: colors.textMuted,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    keyBlock: { gap: S.sm },
    keyRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
    flex: { flex: 1 },
    keyState: { ...TYPE.caption, color: colors.textMuted },
    testRow: { gap: 6, alignItems: 'flex-start' },
    testMessage: { ...TYPE.caption, lineHeight: 17 },
    note: { ...TYPE.caption, color: colors.textFaint, lineHeight: 16 },
  });
