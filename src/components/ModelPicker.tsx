import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type View as ViewType,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import type { ProviderId, Side } from '../types/bot';
import { PROVIDERS, PROVIDER_ORDER, providerLabel } from '../providers/catalog';
import { detectCompany } from '../providers/companies';
import { loadProviderKey, saveProviderKey } from '../providers/keys';
import type { ModelInfo } from '../providers/models';
import {
  ALL_COMPANIES,
  companyFilters,
  filterModels,
  formatFetchedAt,
  nextActiveIndex,
  visibleGroups,
} from '../providers/modelSearch';
import { useProviderModels } from '../providers/useProviderModels';
import { useAppReducedMotion } from '../state/motion';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Button, IconButton } from '../ui/Button';
import { Hint } from '../ui/Card';
import { Chip } from '../ui/Controls';
import { Icon } from '../ui/Icons';
import { useModalKeys } from '../ui/Overlay';
import { ScrollArea } from '../ui/Scrollbar';
import { TextField } from '../ui/TextField';

export interface ModelChoice {
  provider: ProviderId;
  model: string;
  modelName?: string;
  baseUrl?: string;
}

interface Props {
  provider?: ProviderId;
  model: string;
  modelName?: string;
  baseUrl?: string;
  /** Undefined uses the shared key. 'b' uses a Black-only key. */
  keySlot?: Side;
  disabled?: boolean;
  label?: string;
  onChange: (next: ModelChoice) => void;
  onBaseUrlChange?: (baseUrl: string) => void;
  onKeyChanged?: () => void;
}

interface WebKeyEvent {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: { tagName?: string } | null;
  preventDefault?: () => void;
}

interface WebHost {
  addEventListener?: (type: string, fn: (event: WebKeyEvent) => void) => void;
  removeEventListener?: (type: string, fn: (event: WebKeyEvent) => void) => void;
}

type Step = 'provider' | 'model';
type KeyState = 'checking' | 'ready' | 'needs';

function statusText(id: ProviderId, status: KeyState | undefined, baseUrl?: string): string {
  if (status === 'checking' || !status) return 'Checking key…';
  if (id === 'mock') return 'Offline · no key needed';
  if (id === 'custom') {
    const hasUrl = (baseUrl ?? '').trim().length > 0;
    if (!hasUrl && status === 'needs') return 'Needs base URL and key';
    if (!hasUrl) return 'Ready · add a base URL';
    return status === 'ready' ? 'Ready · key saved' : 'Needs key';
  }
  return status === 'ready' ? 'Ready · key saved' : 'Needs key';
}

/**
 * One provider and model picker for the whole app.
 * Step 1 picks a provider. Step 2 syncs its current models, groups them by
 * company and lets the user search, filter, refresh or add an id by hand.
 */
export function ModelPicker({
  provider,
  model,
  modelName,
  baseUrl,
  keySlot,
  disabled = false,
  label = 'Provider and model',
  onChange,
  onBaseUrlChange,
  onKeyChanged,
}: Props) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const reduce = useAppReducedMotion();
  const { width } = useWindowDimensions();
  const desktop = width >= 700;

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('provider');
  const [activeProvider, setActiveProvider] = useState<ProviderId | undefined>(provider);
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState(ALL_COMPANIES);
  const [baseInput, setBaseInput] = useState(baseUrl ?? '');
  const [debouncedBase, setDebouncedBase] = useState((baseUrl ?? '').trim());
  const [keyInput, setKeyInput] = useState('');
  const [keySaving, setKeySaving] = useState(false);
  const [keyNonce, setKeyNonce] = useState(0);
  const [providerStates, setProviderStates] = useState<Partial<Record<ProviderId, KeyState>>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeProviderIndex, setActiveProviderIndex] = useState(0);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const cardRef = useRef<ViewType | null>(null);

  const modelState = useProviderModels({
    enabled: open && step === 'model' && Boolean(activeProvider),
    provider: activeProvider,
    baseUrl: debouncedBase,
    keySlot,
    keyNonce,
  });
  const { reset: resetModels, refresh: refreshModels } = modelState;

  const closePicker = useCallback(() => {
    setOpen(false);
    setKeyInput('');
  }, []);

  useModalKeys(open, closePicker, cardRef);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedBase(baseInput.trim()), 500);
    return () => clearTimeout(timer);
  }, [baseInput]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void (async () => {
      const next: Partial<Record<ProviderId, KeyState>> = {};
      await Promise.all(
        PROVIDER_ORDER.map(async (id) => {
          if (id === 'mock') {
            next[id] = 'ready';
            return;
          }
          const key = await loadProviderKey(id, keySlot).catch(() => null);
          next[id] = key ? 'ready' : 'needs';
        }),
      );
      if (alive) setProviderStates(next);
    })();
    return () => {
      alive = false;
    };
  }, [open, keySlot, keyNonce]);

  useEffect(() => {
    if (!open || step !== 'model' || Platform.OS !== 'web') return;
    const timer = setTimeout(() => {
      const node = searchRef.current as unknown as { focus?: () => void } | null;
      node?.focus?.();
    }, 80);
    return () => clearTimeout(timer);
  }, [open, step, activeProvider]);

  const openPicker = () => {
    if (disabled) return;
    setActiveProvider(provider);
    setStep(provider ? 'model' : 'provider');
    setQuery('');
    setCompany(ALL_COMPANIES);
    setActiveIndex(0);
    setActiveProviderIndex(provider ? PROVIDER_ORDER.indexOf(provider) : 0);
    setBaseInput(baseUrl ?? '');
    setDebouncedBase((baseUrl ?? '').trim());
    setKeyInput('');
    setProviderStates({});
    resetModels();
    setKeyNonce((value) => value + 1);
    setOpen(true);
  };

  const chooseProvider = useCallback(
    (next: ProviderId) => {
      if (next !== provider) {
        onChange({
          provider: next,
          model: '',
          modelName: undefined,
          baseUrl: next === 'custom' ? baseUrl : undefined,
        });
      }
      if (next !== activeProvider) {
        resetModels();
        setQuery('');
        setCompany(ALL_COMPANIES);
        setActiveIndex(0);
        const nextBase = next === 'custom' ? baseUrl ?? '' : '';
        setBaseInput(nextBase);
        setDebouncedBase(nextBase.trim());
      }
      setActiveProvider(next);
      setActiveProviderIndex(PROVIDER_ORDER.indexOf(next));
      setStep('model');
    },
    [activeProvider, baseUrl, onChange, provider, resetModels],
  );

  const selectModel = useCallback(
    (id: string, name: string) => {
      const cleanId = id.trim();
      if (!activeProvider || cleanId.length === 0) return;
      const base = activeProvider === 'custom' ? baseInput.trim() : undefined;
      onChange({
        provider: activeProvider,
        model: cleanId,
        modelName: name.trim() || cleanId,
        baseUrl: base,
      });
      setOpen(false);
      setKeyInput('');
    },
    [activeProvider, baseInput, onChange],
  );

  const commitBase = () => {
    const next = baseInput.trim();
    setDebouncedBase(next);
    onBaseUrlChange?.(next);
  };

  const saveKeyNow = async () => {
    if (!activeProvider || keySaving) return;
    const value = keyInput.trim();
    if (!value) return;
    setKeySaving(true);
    await saveProviderKey(activeProvider, value, keySlot);
    setKeyInput('');
    setKeySaving(false);
    setKeyNonce((valueCount) => valueCount + 1);
    onKeyChanged?.();
  };

  const models = modelState.models;
  const visible = filterModels(models, query, company);
  const groups = visibleGroups(models, query, company);
  const filters = companyFilters(models);
  const currentMatchesProvider = Boolean(model) && provider === activeProvider;
  const currentInList = models.some((item) => item.id === model);
  const showCurrent = currentMatchesProvider && !currentInList && !modelState.loading;
  const cleanQuery = query.trim();
  const showManual =
    cleanQuery.length > 0 &&
    activeProvider !== 'mock' &&
    !models.some((item) => item.id === cleanQuery);

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const host = globalThis as unknown as WebHost;
    const onKey = (event: WebKeyEvent) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        if (step === 'provider') {
          event.preventDefault?.();
          setActiveProviderIndex((index) => nextActiveIndex(index, PROVIDER_ORDER.length, delta));
        } else {
          event.preventDefault?.();
          setActiveIndex((index) => nextActiveIndex(index, visible.length, delta));
        }
        return;
      }
      if (event.key === 'Enter') {
        if (step === 'provider') {
          const next = PROVIDER_ORDER[activeProviderIndex];
          if (next) {
            event.preventDefault?.();
            chooseProvider(next);
          }
        } else if (visible[activeIndex]) {
          event.preventDefault?.();
          selectModel(visible[activeIndex].id, visible[activeIndex].name);
        } else if (cleanQuery) {
          event.preventDefault?.();
          selectModel(cleanQuery, cleanQuery);
        }
        return;
      }
      if (
        step === 'model' &&
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        const tag = event.target?.tagName?.toUpperCase();
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          event.preventDefault?.();
          const node = searchRef.current as unknown as { focus?: () => void } | null;
          node?.focus?.();
          setQuery((current) => `${current}${event.key}`);
          setActiveIndex(0);
        }
      }
    };
    host.addEventListener?.('keydown', onKey);
    return () => host.removeEventListener?.('keydown', onKey);
  }, [
    open,
    step,
    visible,
    activeIndex,
    activeProviderIndex,
    cleanQuery,
    chooseProvider,
    selectModel,
  ]);

  const activeInfo = provider ? PROVIDERS[provider] : null;
  const activeProviderInfo = activeProvider ? PROVIDERS[activeProvider] : null;
  const activeKeyReady = Boolean(modelState.hasKey);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${model ? modelName || model : 'not set'}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={openPicker}
        style={({ pressed }) => [
          styles.trigger,
          pressed && !disabled && styles.triggerPressed,
          disabled && { opacity: 0.5 },
        ]}
      >
        <View
          style={[
            styles.markTile,
            activeInfo ? { backgroundColor: colors.accentSoft, borderColor: colors.accent } : null,
          ]}
        >
          <Text style={[styles.markText, { color: activeInfo ? colors.accent : colors.textMuted }]}>
            {activeInfo?.mark ?? '?'}
          </Text>
        </View>
        <View style={styles.triggerBody}>
          <Text style={styles.triggerLabel}>{label}</Text>
          <Text style={styles.triggerValue} numberOfLines={1}>
            {model ? modelName || model : provider ? 'Choose a model' : 'Choose a provider and model'}
          </Text>
          {activeInfo ? (
            <Text style={styles.triggerMeta} numberOfLines={1}>
              {providerLabel(provider!)}
              {model && modelName && modelName !== model ? ` · ${model}` : ''}
            </Text>
          ) : null}
        </View>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="none" onRequestClose={closePicker}>
        <View style={[styles.sheetRoot, desktop && styles.sheetRootDesktop]}>
          <Animated.View
            entering={reduce ? undefined : FadeIn.duration(160)}
            style={StyleSheet.absoluteFill}
          >
            <Pressable style={styles.backdrop} onPress={closePicker} accessibilityLabel="Close picker" />
          </Animated.View>
          <Animated.View
            ref={cardRef as never}
            entering={
              reduce ? undefined : desktop ? ZoomIn.duration(190) : FadeInDown.duration(220)
            }
            style={[
              styles.card,
              desktop ? styles.cardDesktop : styles.cardMobile,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <View style={[styles.grabber, { backgroundColor: colors.lineStrong }]} />
            <View style={styles.head}>
              {step === 'model' ? (
                <IconButton
                  icon="back"
                  label="Change provider"
                  onPress={() => setStep('provider')}
                  variant="ghost"
                  size={34}
                />
              ) : null}
              <View style={styles.headBody}>
                <Text style={[styles.headTitle, { color: colors.text }]} numberOfLines={1}>
                  {step === 'provider' ? 'Choose a provider' : 'Choose a model'}
                </Text>
                <Text style={[styles.headSub, { color: colors.textMuted }]} numberOfLines={1}>
                  {step === 'provider'
                    ? 'Pick a provider. Its current models load from the provider.'
                    : activeProviderInfo
                      ? `${activeProviderInfo.label} · grouped by company`
                      : 'Grouped by company'}
                </Text>
              </View>
              <IconButton
                icon="close"
                label="Close"
                onPress={closePicker}
                variant="ghost"
                size={34}
              />
            </View>

            {step === 'provider' ? (
              <Animated.View key="provider-step" entering={reduce ? undefined : FadeIn.duration(150)} style={styles.step}>
                <ScrollArea
                  style={styles.listScroll}
                  gutter={10}
                  contentContainerStyle={styles.providerList}
                  keyboardShouldPersistTaps="handled"
                >
                  {PROVIDER_ORDER.map((id, index) => (
                    <ProviderRow
                      key={id}
                      id={id}
                      status={providerStates[id]}
                      selected={id === (activeProvider ?? provider)}
                      keyboardActive={index === activeProviderIndex}
                      baseUrl={id === 'custom' ? (id === activeProvider ? baseInput : baseUrl) : undefined}
                      onPress={() => chooseProvider(id)}
                      onHover={() => setActiveProviderIndex(index)}
                    />
                  ))}
                </ScrollArea>
                <View style={styles.providerFoot}>
                  <Hint>Keys and base URLs stay on this device. Models refresh from the provider.</Hint>
                </View>
              </Animated.View>
            ) : (
              <Animated.View key="model-step" entering={reduce ? undefined : FadeIn.duration(150)} style={styles.step}>
                {activeProviderInfo ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Change provider"
                    onPress={() => setStep('provider')}
                    style={({ pressed }) => [
                      styles.providerBar,
                      { backgroundColor: colors.surfaceRaised, borderColor: colors.line },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View
                      style={[
                        styles.markTileSmall,
                        { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                      ]}
                    >
                      <Text style={[styles.markTextSmall, { color: colors.accent }]}>
                        {activeProviderInfo.mark}
                      </Text>
                    </View>
                    <View style={styles.providerBarBody}>
                      <Text style={[styles.providerBarLabel, { color: colors.textFaint }]}>Provider</Text>
                      <Text style={[styles.providerBarName, { color: colors.text }]} numberOfLines={1}>
                        {activeProviderInfo.label}
                      </Text>
                    </View>
                    <Text style={[styles.changeText, { color: colors.accent }]}>Change</Text>
                    <Icon name="chevron" size={16} color={colors.textMuted} />
                  </Pressable>
                ) : null}

                {activeProvider === 'custom' ? (
                  <View style={[styles.customBox, { backgroundColor: colors.surfaceRaised, borderColor: colors.line }]}>
                    <TextField
                      label="Base URL"
                      value={baseInput}
                      onChangeText={setBaseInput}
                      onBlur={commitBase}
                      placeholder="https://my-gateway.example/v1"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <View style={styles.keyRow}>
                      <View style={styles.flex}>
                        <TextField
                          label="API key"
                          value={keyInput}
                          onChangeText={setKeyInput}
                          placeholder={activeKeyReady ? 'Key saved — paste to replace' : 'Paste the key for this endpoint'}
                          secureTextEntry
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                      <Button
                        label={keySaving ? 'Saving…' : 'Save key'}
                        size="sm"
                        onPress={() => void saveKeyNow()}
                        disabled={keyInput.trim().length === 0 || keySaving}
                        style={styles.saveKeyButton}
                      />
                    </View>
                    <Hint>
                      The app fetches {'{baseUrl}/models'}. If it fails, type a model id in the search box and add it by hand.
                    </Hint>
                  </View>
                ) : null}

                {activeProvider &&
                activeProvider !== 'mock' &&
                activeProvider !== 'custom' &&
                !modelState.hasKey &&
                !modelState.loading ? (
                  <View style={[styles.customBox, { backgroundColor: colors.surfaceRaised, borderColor: colors.line }]}>
                    <Text style={[styles.keyMissing, { color: colors.text }]}>
                      No key saved for {providerLabel(activeProvider)}. The model list syncs after you save one.
                    </Text>
                    <View style={styles.keyRow}>
                      <View style={styles.flex}>
                        <TextField
                          value={keyInput}
                          onChangeText={setKeyInput}
                          placeholder="Paste a key here"
                          secureTextEntry
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                      <Button
                        label={keySaving ? 'Saving…' : 'Save key'}
                        size="sm"
                        onPress={() => void saveKeyNow()}
                        disabled={keyInput.trim().length === 0 || keySaving}
                        style={styles.saveKeyButton}
                      />
                    </View>
                  </View>
                ) : null}

                <View style={[styles.searchBox, { backgroundColor: colors.surfaceRaised, borderColor: colors.line }]}>
                  <Icon name="search" size={17} color={colors.textMuted} />
                  <TextInput
                    ref={searchRef as never}
                    value={query}
                    onChangeText={(text) => {
                      setQuery(text);
                      setActiveIndex(0);
                    }}
                    onSubmitEditing={() => {
                      if (visible[activeIndex]) selectModel(visible[activeIndex].id, visible[activeIndex].name);
                      else if (cleanQuery) selectModel(cleanQuery, cleanQuery);
                    }}
                    placeholder="Search models or companies"
                    placeholderTextColor={colors.textFaint}
                    style={[styles.searchInput, { color: colors.text }]}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                    accessibilityLabel="Search models"
                  />
                  {query.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Clear search"
                      hitSlop={8}
                      onPress={() => {
                        setQuery('');
                        setActiveIndex(0);
                      }}
                    >
                      <Icon name="close" size={16} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>

                {filters.length > 1 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    style={styles.filterScroll}
                    contentContainerStyle={styles.filterRow}
                  >
                    {filters.map((name) => (
                      <Chip
                        key={name}
                        label={name}
                        small
                        active={company === name}
                        onPress={() => {
                          setCompany(name);
                          setActiveIndex(0);
                        }}
                      />
                    ))}
                  </ScrollView>
                ) : null}

                <View style={styles.listHead}>
                  <Text style={[styles.updatedText, { color: colors.textMuted }]} numberOfLines={1}>
                    {modelState.fetchedAt
                      ? formatFetchedAt(modelState.fetchedAt)
                      : modelState.loading
                        ? 'Loading models…'
                        : 'Models sync from the provider'}
                  </Text>
                  <View style={styles.listHeadRight}>
                    {modelState.refreshing ? (
                      <ActivityIndicator size="small" color={colors.accent} />
                    ) : null}
                    <IconButton
                      icon="refresh"
                      label="Refresh models"
                      onPress={refreshModels}
                      variant="ghost"
                      size={32}
                      disabled={
                        modelState.loading || modelState.refreshing || activeProvider === 'mock'
                      }
                      showTooltip={false}
                    />
                  </View>
                </View>

                {modelState.error && models.length > 0 ? (
                  <View style={[styles.errorBanner, { borderColor: colors.warning }]}>
                    <Text style={[styles.errorBannerText, { color: colors.text }]} numberOfLines={2}>
                      {modelState.error}
                    </Text>
                    <Button label="Retry" size="sm" onPress={refreshModels} />
                  </View>
                ) : null}

                <ScrollArea
                  style={styles.listScroll}
                  gutter={10}
                  contentContainerStyle={styles.modelList}
                  keyboardShouldPersistTaps="handled"
                >
                  {modelState.loading ? (
                    <View style={styles.centerBlock}>
                      <ActivityIndicator color={colors.accent} />
                      <Text style={[styles.centerText, { color: colors.textMuted }]}>
                        Loading models from {activeProviderInfo?.label ?? 'the provider'}…
                      </Text>
                    </View>
                  ) : modelState.error && models.length === 0 ? (
                    <View style={styles.centerBlock}>
                      <Icon name="warning" size={24} color={colors.warning} />
                      <Text style={[styles.errorText, { color: colors.text }]}>{modelState.error}</Text>
                      <Button label="Retry" size="sm" onPress={refreshModels} />
                      <Text style={[styles.centerText, { color: colors.textMuted }]}>
                        You can still add a model id by hand. Type it in the search box and choose
                        “Use … as model id”.
                      </Text>
                    </View>
                  ) : null}

                  {showCurrent ? (
                    <Animated.View entering={reduce ? undefined : FadeIn.duration(140)} style={styles.section}>
                      <Text style={[styles.sectionTitle, { color: colors.accent }]}>Current</Text>
                      <ModelRow
                        model={{
                          id: model,
                          name: modelName || model,
                          company: detectCompany(model, modelName),
                        }}
                        selected
                        active={false}
                        note={modelState.fetchedAt ? 'Not in the provider list' : 'Saved model'}
                        onPress={() => selectModel(model, modelName || model)}
                      />
                    </Animated.View>
                  ) : null}

                  {groups.map((group) => (
                    <Animated.View
                      key={group.company}
                      entering={reduce ? undefined : FadeInDown.duration(160)}
                      style={styles.section}
                    >
                      <View style={styles.sectionHead}>
                        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                          {group.company}
                        </Text>
                        <Text style={[styles.sectionCount, { color: colors.textFaint }]}>
                          {group.models.length}
                        </Text>
                      </View>
                      {group.models.map((item) => (
                        <ModelRow
                          key={item.id}
                          model={item}
                          selected={provider === activeProvider && model === item.id}
                          active={visible.findIndex((entry) => entry.id === item.id) === activeIndex}
                          onPress={() => selectModel(item.id, item.name)}
                        />
                      ))}
                    </Animated.View>
                  ))}

                  {!modelState.loading && models.length > 0 && groups.length === 0 && !showManual ? (
                    <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                      No models match your search.
                    </Text>
                  ) : null}

                  {showManual ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => selectModel(cleanQuery, cleanQuery)}
                      style={({ pressed }) => [
                        styles.manualRow,
                        { borderColor: colors.accent, backgroundColor: colors.accentSoft },
                        pressed && { opacity: 0.82 },
                      ]}
                    >
                      <View style={styles.rowBody}>
                        <Text style={[styles.modelName, { color: colors.text }]} numberOfLines={2}>
                          Use “{cleanQuery}” as model id
                        </Text>
                        <Text style={[styles.modelId, { color: colors.textMuted }]}>
                          Add this id by hand
                        </Text>
                      </View>
                      <Icon name="plus" size={17} color={colors.accent} />
                    </Pressable>
                  ) : null}
                </ScrollArea>
              </Animated.View>
            )}
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

interface ProviderRowProps {
  id: ProviderId;
  status?: KeyState;
  selected: boolean;
  keyboardActive: boolean;
  baseUrl?: string;
  onPress: () => void;
  onHover: () => void;
}

function ProviderRow({
  id,
  status,
  selected,
  keyboardActive,
  baseUrl,
  onPress,
  onHover,
}: ProviderRowProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [hovered, setHovered] = useState(false);
  const info = PROVIDERS[id];
  const ready = status === 'ready' || id === 'mock';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onHoverIn={() => {
        setHovered(true);
        onHover();
      }}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.providerRow,
        { backgroundColor: colors.surfaceRaised, borderColor: colors.line },
        (hovered || keyboardActive) && !selected && { borderColor: colors.lineStrong },
        selected && { borderColor: colors.accent, backgroundColor: colors.accentSoft },
        keyboardActive && { borderColor: colors.accent },
        pressed && { opacity: 0.86 },
      ]}
    >
      <View
        style={[
          styles.markTile,
          { backgroundColor: colors.surface, borderColor: colors.line },
          selected && { backgroundColor: colors.accent, borderColor: colors.accent },
        ]}
      >
        <Text style={[styles.markText, { color: selected ? colors.onAccent : colors.accent }]}>
          {info.mark}
        </Text>
      </View>
      <View style={styles.providerRowBody}>
        <Text style={[styles.providerName, { color: colors.text }]} numberOfLines={1}>
          {info.label}
        </Text>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: ready ? colors.success : colors.warning },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              { color: ready ? colors.textMuted : colors.warning },
            ]}
            numberOfLines={1}
          >
            {statusText(id, status, baseUrl)}
          </Text>
        </View>
      </View>
      {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
    </Pressable>
  );
}

interface ModelRowProps {
  model: ModelInfo;
  selected: boolean;
  active: boolean;
  note?: string;
  onPress: () => void;
}

function ModelRow({ model, selected, active, note, onPress }: ModelRowProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${model.name}, ${model.id}`}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.modelRow,
        { backgroundColor: colors.surface, borderColor: colors.line },
        (hovered || active) && !selected && {
          borderColor: colors.lineStrong,
          backgroundColor: colors.surfaceRaised,
        },
        selected && { borderColor: colors.accent, backgroundColor: colors.accentSoft },
        pressed && { opacity: 0.86 },
      ]}
    >
      <View style={styles.rowBody}>
        <Text style={[styles.modelName, { color: colors.text }]} numberOfLines={1}>
          {model.name}
        </Text>
        <Text style={[styles.modelId, { color: colors.textMuted }]} numberOfLines={1}>
          {model.id}
        </Text>
        {note ? (
          <Text style={[styles.modelNote, { color: colors.warning }]} numberOfLines={1}>
            {note}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
    </Pressable>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      padding: S.md,
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      minHeight: 64,
    },
    triggerPressed: { backgroundColor: colors.surfaceRaised, borderColor: colors.lineStrong },
    triggerBody: { flex: 1, gap: 1 },
    triggerLabel: {
      ...TYPE.caption,
      color: colors.textMuted,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    triggerValue: { ...TYPE.bodyStrong, color: colors.text },
    triggerMeta: { ...TYPE.caption, color: colors.textMuted },
    markTile: {
      width: 42,
      height: 42,
      borderRadius: R.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markText: { ...TYPE.label, fontWeight: '800', letterSpacing: 0.4 },
    markTileSmall: {
      width: 34,
      height: 34,
      borderRadius: R.sm,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markTextSmall: { ...TYPE.caption, fontWeight: '800', letterSpacing: 0.3 },
    sheetRoot: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: colors.overlay,
    },
    sheetRootDesktop: { justifyContent: 'center', padding: S.xl },
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    card: {
      borderWidth: 1,
      borderTopWidth: 2,
      borderTopColor: colors.accent,
      shadowColor: colors.shadow,
      shadowOpacity: 0.4,
      shadowRadius: 32,
      shadowOffset: { width: 0, height: 16 },
      elevation: 14,
      overflow: 'hidden',
      paddingTop: S.sm,
    },
    cardMobile: {
      width: '100%',
      height: '88%',
      maxHeight: '92%',
      borderTopLeftRadius: R.xl,
      borderTopRightRadius: R.xl,
      borderBottomWidth: 0,
    },
    cardDesktop: {
      width: '100%',
      maxWidth: 620,
      height: 580,
      maxHeight: '88%',
      borderRadius: R.xl,
      alignSelf: 'center',
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: S.xs },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingHorizontal: S.lg,
      paddingBottom: S.sm,
    },
    headBody: { flex: 1, gap: 1 },
    headTitle: { ...TYPE.headline },
    headSub: { ...TYPE.caption },
    step: { flex: 1, minHeight: 0, gap: S.sm, paddingHorizontal: S.lg, paddingBottom: S.lg },
    listScroll: { flex: 1, minHeight: 0 },
    providerList: { gap: S.sm, paddingBottom: S.sm },
    providerFoot: { paddingTop: S.xs },
    providerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      padding: S.md,
      borderRadius: R.lg,
      borderWidth: 1,
    },
    providerRowBody: { flex: 1, gap: 3 },
    providerName: { ...TYPE.bodyStrong },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusText: { ...TYPE.caption, flexShrink: 1 },
    providerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
    },
    providerBarBody: { flex: 1, gap: 0 },
    providerBarLabel: {
      ...TYPE.caption,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      fontSize: 10,
    },
    providerBarName: { ...TYPE.label, fontWeight: '700' },
    changeText: { ...TYPE.label, fontWeight: '700' },
    customBox: { gap: S.sm, padding: S.md, borderRadius: R.md, borderWidth: 1 },
    keyRow: { flexDirection: 'row', alignItems: 'flex-end', gap: S.sm },
    saveKeyButton: { marginBottom: 1 },
    keyMissing: { ...TYPE.caption, lineHeight: 17 },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      borderWidth: 1,
      borderRadius: R.md,
      paddingHorizontal: S.md,
      minHeight: 44,
    },
    searchInput: {
      flex: 1,
      ...TYPE.body,
      paddingVertical: S.sm,
      outlineStyle: 'none',
    } as never,
    filterScroll: { flexGrow: 0, flexShrink: 0 },
    filterRow: { gap: 6, paddingRight: S.md, paddingVertical: 2 },
    listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.sm },
    listHeadRight: { flexDirection: 'row', alignItems: 'center', gap: S.xs },
    updatedText: { ...TYPE.caption, flex: 1 },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      backgroundColor: colors.surfaceRaised,
    },
    errorBannerText: { ...TYPE.caption, flex: 1, lineHeight: 17 },
    errorText: { ...TYPE.body, textAlign: 'center' },
    modelList: { gap: S.md, paddingBottom: S.md },
    centerBlock: { alignItems: 'center', gap: S.sm, paddingVertical: S.xl, paddingHorizontal: S.md },
    centerText: { ...TYPE.caption, textAlign: 'center', lineHeight: 17 },
    section: { gap: 6 },
    sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sectionTitle: {
      ...TYPE.overline,
      textTransform: 'uppercase',
      fontSize: 10,
    },
    sectionCount: { ...TYPE.caption, fontWeight: '700', fontSize: 10 },
    modelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      minHeight: 54,
    },
    rowBody: { flex: 1, gap: 2 },
    modelName: { ...TYPE.bodyStrong },
    modelId: { ...TYPE.caption, fontSize: 11 },
    modelNote: { ...TYPE.caption, fontWeight: '700', fontSize: 10 },
    manualRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderStyle: 'dashed',
    },
    emptyText: { ...TYPE.caption, textAlign: 'center', paddingVertical: S.lg },
  });
