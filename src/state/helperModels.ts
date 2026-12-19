import { PROVIDER_ORDER } from '../providers/catalog';
import type { Bot, ProviderId } from '../types/bot';
import { readStored, writeStored } from './storage';

export type HelperAction = 'regenerate' | 'format' | 'improve';
export type HelperModel = Pick<Bot, 'provider' | 'model' | 'baseUrl'>;
const key = (action: HelperAction) => `twominds.v3.helper.${action}`;

// Missing or invalid choices require explicit selection, never a character fallback.
export async function loadHelper(action: HelperAction): Promise<HelperModel | null> {
  const value = await readStored<HelperModel>(key(action));
  if (!value || !PROVIDER_ORDER.includes(value.provider) || typeof value.model !== 'string' || !value.model.trim()) return null;
  if (value.provider === 'custom' && (typeof value.baseUrl !== 'string' || !value.baseUrl.trim())) return null;
  return value;
}

/** Picking the same provider again keeps the typed model and base URL. A new provider resets the model. */
export function chooseHelperProvider(
  current: HelperModel | null,
  provider: ProviderId,
  defaultModel: string,
): HelperModel {
  if (current && current.provider === provider) return current;
  return { provider, model: defaultModel };
}

export async function saveHelper(action: HelperAction, choice: HelperModel) {
  const { provider, model, baseUrl } = choice;
  await writeStored(key(action), { provider, model: model.trim(), baseUrl: provider === 'custom' ? baseUrl?.trim() : undefined });
}
