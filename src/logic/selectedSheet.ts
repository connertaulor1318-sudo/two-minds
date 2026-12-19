import { loadProviderKey } from '../providers';
import type { Bot } from '../types/bot';
import type { HelperModel } from '../state/helperModels';
import { runSheetAI, type SheetAiDeps, type SheetAiInput, type SheetAiMode } from './sheetAI';

/** Run the existing sheet pipeline on a temporary mind, never the player's settings. */
export async function runSelectedSheet(bot: Bot, mode: SheetAiMode, input: SheetAiInput, choice: HelperModel,
  deps: Omit<SheetAiDeps, 'settings'> = {}) {
  const { provider, model, baseUrl } = choice;
  let missingKey = false;
  const result = await runSheetAI({ ...bot, provider, model, baseUrl }, mode, input, {
    ...deps,
    async loadKey(id, side) {
      const key = await (deps.loadKey ?? loadProviderKey)(id, side).catch(() => null);
      missingKey = !key;
      return key;
    },
    settings: { useDefaultModel: false, defaultProvider: provider, defaultModel: model },
  });
  if (missingKey) return { ok: false as const, error: 'Add a key for the selected provider in Settings.' };
  return result;
}
