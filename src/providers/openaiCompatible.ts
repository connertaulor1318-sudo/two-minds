import type { ChatMessage, MoveRequest, TalkRequest } from '../types/game';
import { ProviderError } from './errors';
import { postJson, readPath } from './http';
import type { BaseClientConfig, ProviderClient, TestResult } from './types';

export interface OpenAiCompatibleConfig extends BaseClientConfig {
  label: string;
  baseUrl: string;
  extraHeaders?: Record<string, string>;
}

const TINY_PROMPT: ChatMessage[] = [
  { role: 'user', content: 'Reply with the single word: ok' },
];

const clampTemp = (value: number): number => Math.min(1.2, Math.max(0, value));

/**
 * The OpenAI chat shape, used by OpenRouter, CrowLLM, OpenAI and custom gateways.
 * They all take the same body and answer with choices[0].message.content.
 */
export function createOpenAiCompatibleClient(config: OpenAiCompatibleConfig): ProviderClient {
  const base = config.baseUrl.replace(/\/+$/, '');
  const url = `${base}/chat/completions`;

  async function call(messages: ChatMessage[], maxTokens: number, temperature: number): Promise<string> {
    const body = {
      model: config.model,
      messages,
      temperature: clampTemp(temperature),
      max_tokens: maxTokens,
    };

    const data = await postJson({
      url,
      init: {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
          ...(config.extraHeaders ?? {}),
        },
        body: JSON.stringify(body),
      },
      fetchImpl: config.fetchImpl,
      browser: config.browser,
    });

    const content = readPath(data, ['choices', 0, 'message', 'content']);
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new ProviderError('parse', 'No text in the reply.');
    }
    return content;
  }

  return {
    id: `provider:${config.label.toLowerCase()}`,
    label: config.label,
    complete(messages: ChatMessage[], request: MoveRequest): Promise<string> {
      return call(messages, 600, request.temperature ?? config.temperature);
    },
    talk(messages: ChatMessage[], request: TalkRequest): Promise<string> {
      return call(messages, 160, request.temperature ?? config.temperature);
    },
    completeText(messages: ChatMessage[], temperature: number): Promise<string> {
      return call(messages, 700, temperature);
    },
    async testConnection(): Promise<TestResult> {
      try {
        await call(TINY_PROMPT, 8, config.temperature);
        return { ok: true, message: 'Connected. The model answered.' };
      } catch (error) {
        const message = error instanceof ProviderError ? error.message : 'The test failed.';
        return { ok: false, message };
      }
    },
  };
}
