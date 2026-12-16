import { Platform } from 'react-native';
import type { Bot, ProviderId, Side } from '../types/bot';
import { getTableBots } from '../state/minds';
import { loadProviderKey } from './keys';
import { buildClient } from './registry';
import type { ProviderClient } from './types';

export type Prepared =
  | { ok: true; client: ProviderClient }
  | { ok: false; message: string };

export type KeyLoader = (provider: ProviderId, side?: Side) => Promise<string | null>;

const trim = (value: string | undefined): string => (value ?? '').trim();

/**
 * Build the client for one side, after checking what the user set.
 * A missing key or model stops the game with a short message, so it cannot spin.
 */
export async function prepareClient(
  bot: Bot,
  rng: () => number,
  loadKey: KeyLoader = loadProviderKey,
  browser: boolean = Platform.OS === 'web',
): Promise<Prepared> {
  const provider = bot.provider;
  const isMock = provider === 'mock';

  if (!isMock && trim(bot.model).length === 0) {
    return {
      ok: false,
      message: `Add a model id for ${bot.persona.name || 'this mind'} in Settings → Integrations.`,
    };
  }

  if (provider === 'custom' && trim(bot.baseUrl).length === 0) {
    return {
      ok: false,
      message: 'Add the base URL for the custom provider in Settings → Integrations.',
    };
  }

  let apiKey: string | undefined;
  if (!isMock) {
    const key = (await loadKey(provider, bot.side)) ?? undefined;
    if (!key) return { ok: false, message: 'Add a key in Settings → Integrations.' };
    apiKey = key;
  }

  const client = buildClient({
    provider,
    model: trim(bot.model),
    temperature: bot.temperature,
    apiKey,
    baseUrl: bot.baseUrl,
    browser,
    rng,
  });

  return { ok: true, client };
}

/** Convenience: prepare a client for one side of the current table. */
export async function prepareClientForSide(
  side: Side,
  rng: () => number,
): Promise<Prepared> {
  const bots = getTableBots();
  if (!bots) return { ok: false, message: 'Set a mind on White and on Black first.' };
  return prepareClient(side === 'w' ? bots.white : bots.black, rng);
}
