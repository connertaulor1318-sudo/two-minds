import { PROVIDER_ORDER } from '../providers/catalog';
import type { Bot, ProviderId } from '../types/bot';
import { readStored, writeStored } from './storage';

export type HelperAction = 'regenerate' | 'format' | 'improve';
export type HelperModel = Pick<Bot, 'provider' | 'model' | 'baseUrl' | 'modelName'>;
const key = (action: HelperAction) => `twominds.v3.helper.${action}`;

// Missing or invalid choices require explicit selection, never a character fallback.
export async function loadHelper(action: HelperAction): Promise<HelperModel | null> {
  const value = await readStored<HelperModel>(key(action));
  if (!value || !PROVIDER_ORDER.includes(value.provider) || typeof value.model !== 'string' || !value.model.trim()) return null;
  if (value.provider === 'custom' && (typeof value.baseUrl !== 'string' || !value.baseUrl.trim())) return null;
  return {
    provider: value.provider,
    model: value.model,
    baseUrl: value.baseUrl,
    modelName: typeof value.modelName === 'string' && value.modelName.trim() ? value.modelName : undefined,
  };
}

/** Picking the same provider again keeps the typed model and base URL. A new provider resets the model. */
export function chooseHelperProvider(
  current: HelperModel | null,
  provider: ProviderId,
  baseUrl?: string,
): HelperModel {
  if (current && current.provider === provider) return current;
  return { provider, model: '', baseUrl: provider === 'custom' ? baseUrl : undefined };
}

export async function saveHelper(action: HelperAction, choice: HelperModel) {
  const { provider, model, baseUrl, modelName } = choice;
  await writeStored(key(action), {
    provider,
    model: model.trim(),
    modelName: modelName?.trim() || undefined,
    baseUrl: provider === 'custom' ? baseUrl?.trim() : undefined,
  });
}
