import { PROVIDER_ORDER } from '../providers/catalog';
import type { Bot } from '../types/bot';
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

export async function saveHelper(action: HelperAction, choice: HelperModel) {
  const { provider, model, baseUrl } = choice;
  await writeStored(key(action), { provider, model: model.trim(), baseUrl: provider === 'custom' ? baseUrl?.trim() : undefined });
}
