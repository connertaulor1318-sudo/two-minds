import type { ProviderId } from '../types/bot';

export type ProviderShape = 'openai' | 'anthropic' | 'gemini' | 'mock';

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  shape: ProviderShape;
  /** Fixed base URL, or undefined when the user types it. */
  baseUrl?: string;
  /** True when the base URL is set by the app and cannot be typed. */
  fixedBaseUrl: boolean;
  /** Common model ids. The field stays editable, because catalogues change. */
  models: readonly string[];
  /** One short line about the key, shown in Settings. */
  keyNote: string;
}

/**
 * Provider order matters: OpenRouter and CrowLLM are the two main ones,
 * so they are first. CrowLLM's base URL is fixed by the app.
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

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    shape: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    fixedBaseUrl: true,
    models: [
      'openai/gpt-4.1-mini',
      'anthropic/claude-sonnet-4-5',
      'google/gemini-2.5-flash',
      'meta-llama/llama-3.3-70b-instruct',
    ],
    keyNote: 'A key from openrouter.ai.',
  },
  crowllm: {
    id: 'crowllm',
    label: 'CrowLLM',
    shape: 'openai',
    baseUrl: 'https://crowllm.com/v1',
    fixedBaseUrl: true,
    models: ['claude-sonnet-4-5', 'gpt-4o', 'gpt-4o-mini', 'claude-haiku-4-5'],
    keyNote: 'A key from crowllm.com/keys. Copy the exact model id from crowllm.com/models.',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    shape: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    fixedBaseUrl: true,
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    keyNote: 'A key from platform.openai.com.',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    shape: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    fixedBaseUrl: true,
    models: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-1'],
    keyNote: 'A key from console.anthropic.com.',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    shape: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    fixedBaseUrl: true,
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    keyNote: 'A key from Google AI Studio.',
  },
  custom: {
    id: 'custom',
    label: 'Custom (OpenAI shape)',
    shape: 'openai',
    fixedBaseUrl: false,
    models: [],
    keyNote: 'The key your own gateway gave you. Type the base URL of the gateway.',
  },
  mock: {
    id: 'mock',
    label: 'Mock (offline)',
    shape: 'mock',
    fixedBaseUrl: true,
    models: ['mock-1'],
    keyNote: 'No key. The demo bots play offline.',
  },
};

export function providerInfo(id: ProviderId): ProviderInfo {
  return PROVIDERS[id];
}

export const providerLabel = (id: ProviderId): string => PROVIDERS[id].label;

/** The default model for a provider, used when the user has not typed one. */
export function defaultModelFor(id: ProviderId): string {
  return PROVIDERS[id].models[0] ?? '';
}
