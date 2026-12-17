import type { ChatMessage, MoveRequest, TalkRequest } from '../types/game';
import { ProviderError } from './errors';
import { postJson, readPath } from './http';
import type { BaseClientConfig, ProviderClient, TestResult } from './types';

const clampTemp = (value: number): number => Math.min(1.2, Math.max(0, value));

/** Google Gemini uses generateContent with its own body shape. */
export function createGeminiClient(config: BaseClientConfig): ProviderClient {
  const base = (config.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const model = config.model.replace(/^models\//, '');
  const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  async function call(messages: ChatMessage[], maxTokens: number, temperature: number): Promise<string> {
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
      generationConfig: { temperature: clampTemp(temperature), maxOutputTokens: maxTokens },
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
        await call([{ role: 'user', content: 'Reply with the single word: ok' }], 8, config.temperature);
        return { ok: true, message: 'Connected. The model answered.' };
      } catch (error) {
        const message = error instanceof ProviderError ? error.message : 'The test failed.';
        return { ok: false, message };
      }
    },
  };
}
