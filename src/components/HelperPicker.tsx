import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { PROVIDERS, PROVIDER_ORDER, defaultModelFor } from '../providers/catalog';
import {
  chooseHelperProvider,
  loadHelper,
  saveHelper,
  type HelperAction,
  type HelperModel,
} from '../state/helperModels';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Controls';
import { Hint } from '../ui/Card';
import { TextField } from '../ui/TextField';

interface Props {
  action: HelperAction;
  onRun: (model: HelperModel) => void;
}

export function HelperPicker({ action, onRun }: Props) {
  const [choice, setChoice] = useState<HelperModel | null>();
  const [running, setRunning] = useState(false);
  useEffect(() => {
    let active = true;
    void loadHelper(action).then(value => { if (active) setChoice(value); });
    return () => { active = false; };
  }, [action]);

  if (choice === undefined) return <Hint>Loading models…</Hint>;
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } as const;
  const run = () => {
    if (!choice || running) return;
    setRunning(true);
    const model = { ...choice, model: choice.model.trim(), baseUrl: choice.baseUrl?.trim() };
    void saveHelper(action, model);
    onRun(model);
  };
  return (
    <View style={{ gap: 14 }}>
      <Hint>Pick a provider and model. This choice is saved only for this action. Keys come from Settings.</Hint>
      <View style={row}>
        {PROVIDER_ORDER.map(provider => (
          <Chip key={provider} label={PROVIDERS[provider].label} active={choice?.provider === provider}
            onPress={() =>
              setChoice(current => chooseHelperProvider(current ?? null, provider, defaultModelFor(provider)))}
          />
        ))}
      </View>
      {choice?.provider === 'custom' && (
        <TextField label="Base URL" autoCapitalize="none" autoCorrect={false} value={choice.baseUrl ?? ''}
          onChangeText={baseUrl => setChoice({ ...choice, baseUrl })} />
      )}
      {choice && choice.provider !== 'mock' && (
        <>
          <View style={row}>
            {PROVIDERS[choice.provider].models.map(model => (
              <Chip key={model} label={model} active={model === choice.model}
                onPress={() => setChoice({ ...choice, model })} />
            ))}
          </View>
          <TextField label="Model ID" autoCapitalize="none" autoCorrect={false} value={choice.model}
            onChangeText={model => setChoice({ ...choice, model })} />
        </>
      )}
      <Button label={running ? 'Running…' : 'Save and run'} variant="primary" onPress={run}
        disabled={running || !choice?.model.trim() || (choice.provider === 'custom' && !choice.baseUrl?.trim())} />
    </View>
  );
}
