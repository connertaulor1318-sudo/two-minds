import type { ChatMessage, MoveRequest } from '../types/game';
import { ProviderError } from './errors';
import { postJson, readPath } from './http';
import type { BaseClientConfig, ProviderClient, TestResult } from './types';

/** Google Gemini uses generateContent with its own body shape. */
export function createGeminiClient(config: BaseClientConfig): ProviderClient {
  const base = (config.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const model = config.model.replace(/^models\//, '');
  const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  async function call(messages: ChatMessage[], maxTokens: number): Promise<string> {
    const system = messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');
    const user = messages
      .filter((message) => message.role === 'user')
      .map((message) => message.content)
      .join('\n\n');

    const body = {
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: config.temperature, maxOutputTokens: maxTokens },
    };

    const data = await postJson({
      url,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      fetchImpl: config.fetchImpl,
      browser: config.browser,
    });

    const text = readPath(data, ['candidates', 0, 'content', 'parts', 0, 'text']);
    if (typeof text !== 'string' || text.trim().length === 0) {
      throw new ProviderError('parse', 'No text in the reply.');
    }
    return text;
  }

  return {
    id: 'provider:gemini',
    label: 'Google Gemini',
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
