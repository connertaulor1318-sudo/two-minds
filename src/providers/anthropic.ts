import type { ChatMessage, MoveRequest } from '../types/game';
import { ProviderError } from './errors';
import { postJson, readPath } from './http';
import type { BaseClientConfig, ProviderClient, TestResult } from './types';

const ANTHROPIC_VERSION = '2023-06-01';

/** Anthropic uses its own messages API: system on top, then the turns. */
export function createAnthropicClient(config: BaseClientConfig): ProviderClient {
  const base = (config.baseUrl ?? 'https://api.anthropic.com/v1').replace(/\/+$/, '');
  const url = `${base}/messages`;

  async function call(messages: ChatMessage[], maxTokens: number): Promise<string> {
    const system = messages.filter((message) => message.role === 'system').map((message) => message.content);
    const turns = messages.filter((message) => message.role === 'user');

    const body = {
      model: config.model,
      max_tokens: maxTokens,
      temperature: config.temperature,
      system: system.join('\n\n'),
      messages: turns.map((message) => ({ role: 'user', content: message.content })),
    };

    const data = await postJson({
      url,
      init: {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify(body),
      },
      fetchImpl: config.fetchImpl,
      browser: config.browser,
    });

    const blocks = readPath(data, ['content']);
    if (Array.isArray(blocks)) {
      const text = blocks
        .map((block) => readPath(block, ['text']))
        .filter((value): value is string => typeof value === 'string')
        .join('');
      if (text.trim().length > 0) return text;
    }
    throw new ProviderError('parse', 'No text in the reply.');
  }

  return {
    id: 'provider:anthropic',
    label: 'Anthropic',
    complete(messages: ChatMessage[], _request: MoveRequest): Promise<string> {
      return call(messages, 500);
    },
    async testConnection(): Promise<TestResult> {
      try {
        await call([{ role: 'user', content: 'Reply with the single word: ok' }], 8);
        return { ok: true, message: 'Connected. The model answered.' };
      } catch (error) {
        const message = error instanceof ProviderError ? error.message : 'The test failed.';
        return { ok: false, message };
      }
    },
  };
}
