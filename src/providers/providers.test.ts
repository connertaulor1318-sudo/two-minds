import type { Bot } from '../types/bot';
import type { MoveRequest } from '../types/game';
import { difficultyFor } from '../logic/difficulty';
import { makeBot, makeRequest } from '../testing/fixtures';
import { PROVIDER_ORDER, PROVIDERS, defaultModelFor } from './catalog';
import { ProviderError } from './errors';
import { buildClient } from './registry';
import { prepareClient } from './runtime';
import { buildMessages } from '../prompts/move';

interface Captured {
  url: string;
  init: {
    headers: Record<string, string>;
    body: string;
  };
}

/** A fake fetch that records the request and answers with a fixed status and body. */
function fakeFetch(status: number, body: unknown) {
  const calls: Captured[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init: init as Captured['init'] });
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => text,
    } as unknown as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

function failingFetch(error: Error) {
  const impl = (async () => {
    throw error;
  }) as unknown as typeof fetch;
  return impl;
}

const request: MoveRequest = makeRequest();
const messages = buildMessages(request, difficultyFor('club'));

const okOpenAi = { choices: [{ message: { content: '{"move":"e2e4"}' } }] };
const okAnthropic = { content: [{ type: 'text', text: '{"move":"e2e4"}' }] };
const okGemini = { candidates: [{ content: { parts: [{ text: '{"move":"e2e4"}' }] } }] };

describe('provider catalogue', () => {
  it('puts OpenRouter and CrowLLM first', () => {
    expect(PROVIDER_ORDER[0]).toBe('openrouter');
    expect(PROVIDER_ORDER[1]).toBe('crowllm');
    expect(PROVIDER_ORDER).toHaveLength(7);
  });

  it('fixes the CrowLLM base URL to the /v1 path', () => {
    expect(PROVIDERS.crowllm.baseUrl).toBe('https://crowllm.com/v1');
    expect(PROVIDERS.crowllm.fixedBaseUrl).toBe(true);
  });

  it('has model ids for both main providers, with CrowLLM ids left plain', () => {
    expect(PROVIDERS.openrouter.models).toContain('openai/gpt-4.1-mini');
    expect(PROVIDERS.openrouter.models).toContain('anthropic/claude-sonnet-4-5');
    expect(PROVIDERS.crowllm.models).toContain('claude-sonnet-4-5');
    expect(PROVIDERS.crowllm.models).toContain('gpt-4o');
  });

  it('gives every provider a starting model except the custom one', () => {
    for (const provider of PROVIDER_ORDER) {
      if (provider === 'custom') expect(defaultModelFor(provider)).toBe('');
      else expect(defaultModelFor(provider).length).toBeGreaterThan(0);
    }
  });
});

describe('OpenAI-shaped adapters', () => {
  it('sends an OpenAI chat request for OpenAI', async () => {
    const { impl, calls } = fakeFetch(200, okOpenAi);
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.6,
      apiKey: 'sk-test',
      fetchImpl: impl,
    });
    const raw = await client.complete(messages, request);

    expect(raw).toBe('{"move":"e2e4"}');
    expect(calls[0].url).toBe('https://api.openai.com/v1/chat/completions');
    expect(calls[0].init.headers.Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(calls[0].init.body) as { model: string; temperature: number };
    expect(body.model).toBe('gpt-4o-mini');
    // The per-move temperature from the request is sent (it carries the mood change).
    expect(body.temperature).toBe(request.temperature);
  });

  it('adds the OpenRouter headers', async () => {
    const { impl, calls } = fakeFetch(200, okOpenAi);
    const client = buildClient({
      provider: 'openrouter',
      model: 'openai/gpt-4.1-mini',
      temperature: 0.7,
      apiKey: 'or-test',
      fetchImpl: impl,
    });
    await client.complete(messages, request);

    expect(calls[0].url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(calls[0].init.headers['HTTP-Referer']).toBeTruthy();
    expect(calls[0].init.headers['X-Title']).toBe('Two Minds');
    expect(calls[0].init.headers.Authorization).toBe('Bearer or-test');
  });

  it('uses the fixed CrowLLM base URL', async () => {
    const { impl, calls } = fakeFetch(200, okOpenAi);
    const client = buildClient({
      provider: 'crowllm',
      model: 'claude-sonnet-4-5',
      temperature: 0.5,
      apiKey: 'cl-test',
      baseUrl: 'https://something-else.example',
      fetchImpl: impl,
    });
    await client.complete(messages, request);
    expect(calls[0].url).toBe('https://crowllm.com/v1/chat/completions');
  });

  it('uses the typed base URL for a custom gateway', async () => {
    const { impl, calls } = fakeFetch(200, okOpenAi);
    const client = buildClient({
      provider: 'custom',
      model: 'my-model',
      temperature: 0.5,
      apiKey: 'c-test',
      baseUrl: 'https://gateway.example/v1/',
      fetchImpl: impl,
    });
    await client.complete(messages, request);
    expect(calls[0].url).toBe('https://gateway.example/v1/chat/completions');
  });
});

describe('Anthropic adapter', () => {
  it('sends the messages API shape with its own headers', async () => {
    const { impl, calls } = fakeFetch(200, okAnthropic);
    const client = buildClient({
      provider: 'anthropic',
      model: 'claude-sonnet-4-5',
      temperature: 0.4,
      apiKey: 'an-test',
      fetchImpl: impl,
    });
    const raw = await client.complete(messages, request);

    expect(raw).toBe('{"move":"e2e4"}');
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/messages');
    expect(calls[0].init.headers['x-api-key']).toBe('an-test');
    expect(calls[0].init.headers['anthropic-version']).toBe('2023-06-01');
    expect(calls[0].init.headers['anthropic-dangerous-direct-browser-access']).toBe('true');
    const body = JSON.parse(calls[0].init.body) as {
      system: string;
      messages: { role: string; content: string }[];
    };
    expect(body.system).toContain('THE RULES OF THE GAME');
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].role).toBe('user');
  });
});

describe('Gemini adapter', () => {
  it('sends generateContent with the key and system instruction', async () => {
    const { impl, calls } = fakeFetch(200, okGemini);
    const client = buildClient({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      temperature: 0.5,
      apiKey: 'gm-test',
      fetchImpl: impl,
    });
    const raw = await client.complete(messages, request);

    expect(raw).toBe('{"move":"e2e4"}');
    expect(calls[0].url).toContain('/models/gemini-2.5-flash:generateContent');
    expect(calls[0].url).toContain('key=gm-test');
    const body = JSON.parse(calls[0].init.body) as {
      systemInstruction: { parts: { text: string }[] };
      contents: unknown[];
    };
    expect(body.systemInstruction.parts[0].text).toContain('THE RULES OF THE GAME');
    expect(body.contents).toHaveLength(1);
  });
});

describe('error mapping', () => {
  async function runWithStatus(status: number, body: string): Promise<ProviderError> {
    const { impl } = fakeFetch(status, body);
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.5,
      apiKey: 'sk-test',
      fetchImpl: impl,
    });
    try {
      await client.complete(messages, request);
    } catch (error) {
      if (error instanceof ProviderError) return error;
      throw error;
    }
    throw new Error('the call should have failed');
  }

  it('turns a refused key into plain words', async () => {
    const error = await runWithStatus(401, '{"error":"bad key"}');
    expect(error.kind).toBe('auth');
    expect(error.message).toBe('The key was refused.');
    expect(error.fatal).toBe(true);
  });

  it('turns a missing model into plain words', async () => {
    const notFound = await runWithStatus(404, '{"error":"not found"}');
    expect(notFound.message).toBe('The model was not found. Check the model id.');
    expect(notFound.fatal).toBe(true);

    const badModel = await runWithStatus(400, '{"error":{"message":"unknown model: foo"}}');
    expect(badModel.kind).toBe('model');
  });

  it('calls a busy provider busy and a broken one broken', async () => {
    expect((await runWithStatus(429, '')).message).toBe('The provider is busy. Try again in a moment.');
    expect((await runWithStatus(503, '')).message).toBe('The provider had a problem. Try again later.');
  });

  it('keeps a plain request error as a non fatal config error', async () => {
    const error = await runWithStatus(400, '{"error":"temperature is too high"}');
    expect(error.kind).toBe('config');
    expect(error.message).toContain('could not use that request');
  });

  it('says there is no network when the call cannot be made', async () => {
    const { impl } = fakeFetch(200, okOpenAi);
    void impl;
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.5,
      apiKey: 'sk-test',
      fetchImpl: failingFetch(new Error('Network request failed')),
    });
    await expect(client.complete(messages, request)).rejects.toMatchObject({
      kind: 'network',
      message: 'No network. Check the connection.',
    });
  });

  it('says the provider blocks browsers when the web target fails', async () => {
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.5,
      apiKey: 'sk-test',
      browser: true,
      fetchImpl: failingFetch(new TypeError('Failed to fetch')),
    });
    await expect(client.complete(messages, request)).rejects.toMatchObject({
      kind: 'browser',
      message: 'This provider blocks requests from a browser.',
    });
  });

  it('calls an unreadable reply unreadable', async () => {
    const { impl } = fakeFetch(200, 'not json at all');
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.5,
      apiKey: 'sk-test',
      fetchImpl: impl,
    });
    await expect(client.complete(messages, request)).rejects.toMatchObject({
      kind: 'parse',
    });
  });
});

describe('testConnection', () => {
  it('reports a connection in plain words', async () => {
    const { impl } = fakeFetch(200, okOpenAi);
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.5,
      apiKey: 'sk-test',
      fetchImpl: impl,
    });
    await expect(client.testConnection()).resolves.toEqual({
      ok: true,
      message: 'Connected. The model answered.',
    });
  });

  it('reports a refused key in plain words', async () => {
    const { impl } = fakeFetch(401, '{"error":"bad key"}');
    const client = buildClient({
      provider: 'openai',
      model: 'gpt-4o-mini',
      temperature: 0.5,
      apiKey: 'sk-test',
      fetchImpl: impl,
    });
    await expect(client.testConnection()).resolves.toEqual({
      ok: false,
      message: 'The key was refused.',
    });
  });

  it('says the mock is ready with no key', async () => {
    const client = buildClient({ provider: 'mock', model: 'mock-1', temperature: 0.5 });
    await expect(client.testConnection()).resolves.toMatchObject({ ok: true });
  });
});

describe('building a client needs a key', () => {
  it('asks for a key in plain words and nothing more', () => {
    expect(() =>
      buildClient({ provider: 'openrouter', model: 'openai/gpt-4.1-mini', temperature: 0.7 }),
    ).toThrow('Add a key in Settings → White mind.');
  });
});

describe('prepareClient', () => {
  const keyFor = (key: string | null) => async () => key;

  it('lets the Mock provider run with no key at all', async () => {
    const bot: Bot = makeBot({ provider: 'mock', model: 'mock-1' });
    const prepared = await prepareClient(bot, () => 0.5, keyFor(null));
    expect(prepared.ok).toBe(true);
    if (prepared.ok) expect(prepared.client.id).toContain('mock');
  });

  it('stops with a plain message when the model id is empty', async () => {
    const bot: Bot = makeBot({ provider: 'openai', model: '   ' });
    const prepared = await prepareClient(bot, () => 0.5, keyFor('sk-test'));
    expect(prepared).toEqual({
      ok: false,
      message: `Add a model id for ${bot.persona.name} in Settings → White mind.`,
    });
  });

  it('stops with "Add a key in Settings → White mind." when the key is missing', async () => {
    const bot: Bot = makeBot({ provider: 'openai', model: 'gpt-4o-mini' });
    const prepared = await prepareClient(bot, () => 0.5, keyFor(null));
    expect(prepared).toEqual({ ok: false, message: 'Add a key in Settings → White mind.' });
  });

  it('stops when a custom provider has no base URL', async () => {
    const bot: Bot = makeBot({ provider: 'custom', model: 'my-model', baseUrl: '' });
    const prepared = await prepareClient(bot, () => 0.5, keyFor('c-test'));
    expect(prepared.ok).toBe(false);
    if (!prepared.ok) expect(prepared.message).toContain('base URL');
  });

  it('builds a client when everything is set', async () => {
    const bot: Bot = makeBot({ provider: 'crowllm', model: 'claude-sonnet-4-5' });
    const prepared = await prepareClient(bot, () => 0.5, keyFor('cl-test'));
    expect(prepared.ok).toBe(true);
    if (prepared.ok) expect(prepared.client.label).toBe('CrowLLM');
  });
});
