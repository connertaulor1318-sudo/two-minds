import type { ChatMessage, MoveRequest } from '../types/game';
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

/**
 * The OpenAI chat shape, used by OpenRouter, CrowLLM, OpenAI and custom gateways.
 * They all take the same body and answer with choices[0].message.content.
 */
export function createOpenAiCompatibleClient(config: OpenAiCompatibleConfig): ProviderClient {
  const base = config.baseUrl.replace(/\/+$/, '');
  const url = `${base}/chat/completions`;

  async function call(messages: ChatMessage[], maxTokens: number): Promise<string> {
    const body = {
      model: config.model,
      messages,
      temperature: config.temperature,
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
    complete(messages: ChatMessage[], _request: MoveRequest): Promise<string> {
      return call(messages, 500);
    },
    async testConnection(): Promise<TestResult> {
      try {
        await call(TINY_PROMPT, 8);
        return { ok: true, message: 'Connected. The model answered.' };
      } catch (error) {
        const message = error instanceof ProviderError ? error.message : 'The test failed.';
        return { ok: false, message };
      }
    },
  };
}
