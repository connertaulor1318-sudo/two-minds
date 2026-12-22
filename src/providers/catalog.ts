import type { ProviderId } from '../types/bot';

export type ProviderShape = 'openai' | 'anthropic' | 'gemini' | 'mock';

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  /** Short two-letter mark for the provider tile. */
  mark: string;
  shape: ProviderShape;
  /** Fixed base URL, or undefined when the user types it. */
  baseUrl?: string;
  /** True when the base URL is set by the app and cannot be typed. */
  fixedBaseUrl: boolean;
  /** One short line about the key, shown in Settings. */
  keyNote: string;
}

/**
 * Provider order matters: OpenRouter and CrowLLM are the two main ones,
 * so they are first. CrowLLM's base URL is fixed by the app.
 * Model lists are not kept here: each provider is asked for its current list.
 */
export const PROVIDER_ORDER: readonly ProviderId[] = [
  'openrouter',
  'crowllm',
  'openai',
  'anthropic',
  'gemini',
  'custom',
  'mock',
];

export const MOCK_MODEL = 'mock-1';

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    mark: 'OR',
    shape: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    fixedBaseUrl: true,
    keyNote: 'A key from openrouter.ai.',
  },
  crowllm: {
    id: 'crowllm',
    label: 'CrowLLM',
    mark: 'CL',
    shape: 'openai',
    baseUrl: 'https://crowllm.com/v1',
    fixedBaseUrl: true,
    keyNote: 'A key from crowllm.com/keys. The model list is fetched from crowllm.com.',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    mark: 'OA',
    shape: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    fixedBaseUrl: true,
    keyNote: 'A key from platform.openai.com.',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    mark: 'AN',
    shape: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    fixedBaseUrl: true,
    keyNote: 'A key from console.anthropic.com.',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    mark: 'GM',
    shape: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    fixedBaseUrl: true,
    keyNote: 'A key from Google AI Studio.',
  },
  custom: {
    id: 'custom',
    label: 'Custom (OpenAI shape)',
    mark: 'CX',
    shape: 'openai',
    fixedBaseUrl: false,
    keyNote: 'The base URL and key your own OpenAI-compatible gateway gave you.',
  },
  mock: {
    id: 'mock',
    label: 'Mock (offline)',
    mark: 'MK',
    shape: 'mock',
    fixedBaseUrl: true,
    keyNote: 'Mock plays offline with no key.',
  },
};

export function providerInfo(id: ProviderId): ProviderInfo {
  return PROVIDERS[id];
}

export const providerLabel = (id: ProviderId): string => PROVIDERS[id].label;

/**
 * Offline Mock has one fixed engine id. Real providers have no baked-in model:
 * the picker fetches their current list, or the user adds an id by hand.
 */
export function defaultModelFor(id: ProviderId): string {
  return id === 'mock' ? MOCK_MODEL : '';
}
