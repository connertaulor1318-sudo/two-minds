import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { loadHelper, saveHelper, type HelperAction, type HelperModel } from '../state/helperModels';
import { Button } from '../ui/Button';
import { Hint } from '../ui/Card';
import { ModelPicker } from './ModelPicker';

interface Props {
  action: HelperAction;
  onRun: (model: HelperModel) => void;
}

export function HelperPicker({ action, onRun }: Props) {
  const [choice, setChoice] = useState<HelperModel | null>();
  const [running, setRunning] = useState(false);
  useEffect(() => {
    let active = true;
    void loadHelper(action).then((value) => {
      if (active) setChoice(value);
    });
    return () => {
      active = false;
    };
  }, [action]);

  if (choice === undefined) return <Hint>Loading models…</Hint>;
  const run = () => {
    if (!choice || running || !choice.model.trim()) return;
    if (choice.provider === 'custom' && !(choice.baseUrl ?? '').trim()) return;
    setRunning(true);
    const model: HelperModel = {
      provider: choice.provider,
      model: choice.model.trim(),
      modelName: choice.modelName?.trim() || undefined,
      baseUrl: choice.baseUrl?.trim(),
    };
    void saveHelper(action, model);
    onRun(model);
  };
  const missingCustomUrl = choice?.provider === 'custom' && !(choice.baseUrl ?? '').trim();
  return (
    <View style={{ gap: 14 }}>
      <Hint>
        Pick a provider and model. This choice is saved only for this action. Keys come from
        Settings.
      </Hint>
      <ModelPicker
        label="Provider and model"
        provider={choice?.provider}
        model={choice?.model ?? ''}
        modelName={choice?.modelName}
        baseUrl={choice?.baseUrl}
        onChange={(next) =>
          setChoice({
            provider: next.provider,
            model: next.model,
            modelName: next.modelName,
            baseUrl: next.provider === 'custom' ? next.baseUrl : undefined,
          })
        }
        onBaseUrlChange={(baseUrl) =>
          setChoice((current) =>
            current
              ? { ...current, baseUrl }
              : { provider: 'custom', model: '', baseUrl },
          )
        }
      />
      {missingCustomUrl ? <Hint>Add the base URL of your custom endpoint in the picker.</Hint> : null}
      <Button
        label={running ? 'Running…' : 'Save and run'}
        variant="primary"
        onPress={run}
        disabled={running || !choice?.model.trim() || missingCustomUrl}
      />
    </View>
  );
}
