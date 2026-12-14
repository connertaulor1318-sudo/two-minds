import { Platform } from 'react-native';
import type { ChatMessage, MoveRequest } from '../types/game';
import type { ProviderId } from '../types/bot';
import { MockClient } from '../mock/mockClient';
import { voiceForArchetype } from '../mock/voices';
import type { Archetype } from '../types/persona';
import { PROVIDERS } from './catalog';
import { missingKeyError } from './errors';
import { createOpenAiCompatibleClient } from './openaiCompatible';
import { createAnthropicClient } from './anthropic';
import { createGeminiClient } from './gemini';
import type { ProviderClient, TestResult } from './types';

export interface BuildClientInput {
  provider: ProviderId;
  model: string;
  temperature: number;
  /** Missing only for the Mock provider. */
  apiKey?: string;
  /** Only for the custom provider. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  browser?: boolean;
  /** Offline voice, only for the Mock provider. */
  mockVoiceId?: string;
  archetype?: Archetype;
  rng?: () => number;
}

const DESKTOP_REFERER = 'https://two-minds.app';

/** Every provider behind one interface. */
export function buildClient(input: BuildClientInput): ProviderClient {
  const info = PROVIDERS[input.provider];

  if (input.provider === 'mock') {
    const voiceId = input.mockVoiceId ?? voiceForArchetype(input.archetype ?? 'other');
    const mock = new MockClient(voiceId, input.rng ?? Math.random);
    return {
      id: mock.id,
      label: info.label,
      complete(messages: ChatMessage[], request: MoveRequest): Promise<string> {
        return mock.complete(messages, request);
      },
      async testConnection(): Promise<TestResult> {
        return { ok: true, message: 'The offline provider is ready. No key needed.' };
      },
    };
  }

  const apiKey = input.apiKey ?? '';
  if (apiKey.trim().length === 0) throw missingKeyError();

  const shared = {
    apiKey,
    model: input.model,
    temperature: input.temperature,
    fetchImpl: input.fetchImpl,
    browser: input.browser ?? Platform.OS === 'web',
  };

  switch (input.provider) {
    case 'openrouter':
      return createOpenAiCompatibleClient({
        ...shared,
        label: info.label,
        baseUrl: info.baseUrl ?? 'https://openrouter.ai/api/v1',
        extraHeaders: {
          'HTTP-Referer': DESKTOP_REFERER,
          'X-Title': 'Two Minds',
        },
      });
    case 'crowllm':
      // CrowLLM's base URL is fixed: it must keep the /v1 path.
      return createOpenAiCompatibleClient({
        ...shared,
        label: info.label,
        baseUrl: 'https://crowllm.com/v1',
      });
    case 'openai':
      return createOpenAiCompatibleClient({
        ...shared,
        label: info.label,
        baseUrl: info.baseUrl ?? 'https://api.openai.com/v1',
      });
    case 'custom':
      return createOpenAiCompatibleClient({
        ...shared,
        label: info.label,
        baseUrl: (input.baseUrl ?? '').replace(/\/+$/, ''),
      });
    case 'anthropic':
      return createAnthropicClient({ ...shared, baseUrl: info.baseUrl });
    case 'gemini':
      return createGeminiClient({ ...shared, baseUrl: info.baseUrl });
    default:
      throw missingKeyError();
  }
}
