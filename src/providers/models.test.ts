import {
  fetchProviderModels,
  modelFetchMessage,
  modelsUrl,
  ModelFetchError,
  parseAnthropicPage,
  parseGeminiModels,
  parseOpenAiModels,
  parseOpenRouterModels,
} from './models';

interface Captured {
  url: string;
  init: { method?: string; headers?: Record<string, string> };
}

function fakeFetch(handler: (url: string, init: RequestInit) => { status: number; body: unknown }) {
  const calls: Captured[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init: { method: init.method, headers: init.headers as Record<string, string> } });
    const result = handler(url, init);
    const text = typeof result.body === 'string' ? result.body : JSON.stringify(result.body);
    return {
      ok: result.status >= 200 && result.status < 300,
      status: result.status,
      text: async () => text,
    } as unknown as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe('model parsers', () => {
  it('reads OpenRouter ids and names', () => {
    const models = parseOpenRouterModels({
      data: [
        { id: 'deepseek/deepseek-chat', name: 'DeepSeek: DeepSeek Chat' },
        { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o mini' },
        { id: 'no-name/model' },
        { id: 'deepseek/deepseek-chat', name: 'Duplicate' },
        { name: 'No id' },
      ],
    });
    expect(models).toEqual([
      { id: 'deepseek/deepseek-chat', name: 'DeepSeek: DeepSeek Chat' },
      { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o mini' },
      { id: 'no-name/model', name: 'no-name/model' },
    ]);
  });

  it('reads OpenAI-compatible plain arrays and { data } lists', () => {
    expect(parseOpenAiModels([{ id: 'a' }, { id: 'b', name: 'Bee' }, 'c', { nope: true }])).toEqual([
      { id: 'a', name: 'a' },
      { id: 'b', name: 'Bee' },
      { id: 'c', name: 'c' },
    ]);
    expect(parseOpenAiModels({ data: [{ id: 'gpt-x', display_name: 'GPT X' }] })).toEqual([
      { id: 'gpt-x', name: 'GPT X' },
    ]);
    expect(parseOpenAiModels({ models: [{ id: 'm1', name: 'M1' }] })).toEqual([
      { id: 'm1', name: 'M1' },
    ]);
    expect(parseOpenAiModels('nope')).toEqual([]);
  });

  it('reads Anthropic pages with pagination fields', () => {
    const page = parseAnthropicPage({
      data: [
        { id: 'claude-a', display_name: 'Claude A' },
        { id: 'claude-b', display_name: 'Claude B' },
      ],
      has_more: true,
      last_id: 'claude-b',
    });
    expect(page).toEqual({
      models: [
        { id: 'claude-a', name: 'Claude A' },
        { id: 'claude-b', name: 'Claude B' },
      ],
      hasMore: true,
      lastId: 'claude-b',
    });
    expect(parseAnthropicPage({ data: [{ id: 'only' }], has_more: true })).toEqual({
      models: [{ id: 'only', name: 'only' }],
      hasMore: true,
      lastId: 'only',
    });
  });

  it('keeps only Gemini generateContent models and strips models/', () => {
    const page = parseGeminiModels({
      models: [
        { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/embedding-001', displayName: 'Embedding', supportedGenerationMethods: ['embedContent'] },
        { name: 'models/gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', supportedGenerationMethods: ['generateContent', 'countTokens'] },
        { name: 'models/no-methods', displayName: 'No methods' },
      ],
      nextPageToken: 'next-token',
    });
    expect(page.models).toEqual([
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
    ]);
    expect(page.nextPageToken).toBe('next-token');
  });
});

describe('model endpoints', () => {
  it('builds the right URL for each provider', () => {
    expect(modelsUrl('openrouter')).toBe('https://openrouter.ai/api/v1/models');
    expect(modelsUrl('openai')).toBe('https://api.openai.com/v1/models');
    expect(modelsUrl('crowllm')).toBe('https://crowllm.com/v1/models');
    expect(modelsUrl('anthropic')).toBe('https://api.anthropic.com/v1/models');
    expect(modelsUrl('gemini')).toBe('https://generativelanguage.googleapis.com/v1beta/models');
    expect(modelsUrl('custom', 'https://gateway.example/v1/')).toBe('https://gateway.example/v1/models');
    expect(modelsUrl('custom', 'https://gateway.example/v1/models')).toBe('https://gateway.example/v1/models');
  });
});

describe('fetchProviderModels', () => {
  it('fetches OpenRouter with the key and groups companies', async () => {
    const { impl, calls } = fakeFetch(() => ({
      status: 200,
      body: {
        data: [
          { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat' },
          { id: 'meta-llama/llama-3.3-70b', name: 'Llama 3.3 70B' },
        ],
      },
    }));
    const models = await fetchProviderModels({ provider: 'openrouter', apiKey: 'or-key', fetchImpl: impl });
    expect(calls[0].url).toBe('https://openrouter.ai/api/v1/models');
    expect(calls[0].init.headers?.Authorization).toBe('Bearer or-key');
    expect(calls[0].init.headers?.['X-Title']).toBe('Two Minds');
    expect(models).toEqual([
      { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat', company: 'DeepSeek' },
      { id: 'meta-llama/llama-3.3-70b', name: 'Llama 3.3 70B', company: 'Meta' },
    ]);
  });

  it('fetches OpenAI and CrowLLM from /v1/models with a Bearer key', async () => {
    for (const [provider, expectedUrl] of [
      ['openai', 'https://api.openai.com/v1/models'],
      ['crowllm', 'https://crowllm.com/v1/models'],
    ] as const) {
      const { impl, calls } = fakeFetch(() => ({
        status: 200,
        body: { data: [{ id: 'claude-sonnet', name: 'Claude Sonnet' }] },
      }));
      const models = await fetchProviderModels({ provider, apiKey: 'key-1', fetchImpl: impl });
      expect(calls[0].url).toBe(expectedUrl);
      expect(calls[0].init.headers?.Authorization).toBe('Bearer key-1');
      expect(models[0]).toEqual({ id: 'claude-sonnet', name: 'Claude Sonnet', company: 'Anthropic' });
    }
  });

  it('reads a custom endpoint plain array and falls back to /v1/models on 404', async () => {
    const direct = fakeFetch(() => ({
      status: 200,
      body: [{ id: 'gpt-local', name: 'Local GPT' }],
    }));
    const models = await fetchProviderModels({
      provider: 'custom',
      apiKey: 'c-key',
      baseUrl: 'https://gateway.example/v1',
      fetchImpl: direct.impl,
    });
    expect(direct.calls[0].url).toBe('https://gateway.example/v1/models');
    expect(models[0].company).toBe('OpenAI');

    const fallback = fakeFetch((url) =>
      url.endsWith('/v1/models')
        ? { status: 200, body: { data: [{ id: 'deepseek-r1', name: 'DeepSeek R1' }] } }
        : { status: 404, body: { error: 'not found' } },
    );
    const fallbackModels = await fetchProviderModels({
      provider: 'custom',
      apiKey: 'c-key',
      baseUrl: 'https://gateway.example',
      fetchImpl: fallback.impl,
    });
    expect(fallback.calls.map((call) => call.url)).toEqual([
      'https://gateway.example/models',
      'https://gateway.example/v1/models',
    ]);
    expect(fallbackModels[0]).toMatchObject({ id: 'deepseek-r1', company: 'DeepSeek' });
  });

  it('follows Anthropic pagination with has_more and last_id', async () => {
    const { impl, calls } = fakeFetch((url) =>
      url.includes('after_id=claude-b')
        ? {
            status: 200,
            body: { data: [{ id: 'claude-c', display_name: 'Claude C' }], has_more: false },
          }
        : {
            status: 200,
            body: {
              data: [
                { id: 'claude-a', display_name: 'Claude A' },
                { id: 'claude-b', display_name: 'Claude B' },
              ],
              has_more: true,
              last_id: 'claude-b',
            },
          },
    );
    const models = await fetchProviderModels({ provider: 'anthropic', apiKey: 'an-key', fetchImpl: impl });
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/models?limit=1000');
    expect(calls[1].url).toBe('https://api.anthropic.com/v1/models?limit=1000&after_id=claude-b');
    expect(calls[0].init.headers?.['x-api-key']).toBe('an-key');
    expect(calls[0].init.headers?.['anthropic-version']).toBe('2023-06-01');
    expect(models.map((model) => model.id)).toEqual(['claude-a', 'claude-b', 'claude-c']);
    expect(models.every((model) => model.company === 'Anthropic')).toBe(true);
  });

  it('fetches Gemini with the key query and filters unsupported models', async () => {
    const { impl, calls } = fakeFetch(() => ({
      status: 200,
      body: {
        models: [
          { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/text-embedding-004', displayName: 'Embedding', supportedGenerationMethods: ['embedContent'] },
        ],
      },
    }));
    const models = await fetchProviderModels({ provider: 'gemini', apiKey: 'gm key', fetchImpl: impl });
    expect(calls[0].url).toContain('https://generativelanguage.googleapis.com/v1beta/models?key=gm%20key');
    expect(models).toEqual([
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', company: 'Google' },
    ]);
  });

  it('returns the offline Mock model without any fetch', async () => {
    const impl = jest.fn() as unknown as typeof fetch;
    const models = await fetchProviderModels({ provider: 'mock', fetchImpl: impl });
    expect(impl).not.toHaveBeenCalled();
    expect(models[0]).toMatchObject({ id: 'mock-1' });
  });

  it('gives clear plain errors for missing key, base URL, auth, server and bad JSON', async () => {
    await expect(fetchProviderModels({ provider: 'openai' })).rejects.toMatchObject({
      kind: 'auth',
      message: 'Add a key for this provider to sync its models.',
    });
    await expect(
      fetchProviderModels({ provider: 'custom', apiKey: 'c-key', baseUrl: '' }),
    ).rejects.toMatchObject({ kind: 'config' });

    const unauthorized = fakeFetch(() => ({ status: 401, body: {} }));
    await expect(
      fetchProviderModels({ provider: 'openai', apiKey: 'bad', fetchImpl: unauthorized.impl }),
    ).rejects.toMatchObject({ kind: 'auth', message: 'The key was refused. Check the key and try again.' });

    const broken = fakeFetch(() => ({ status: 503, body: {} }));
    await expect(
      fetchProviderModels({ provider: 'openai', apiKey: 'key', fetchImpl: broken.impl }),
    ).rejects.toMatchObject({ kind: 'server' });

    const notJson = fakeFetch(() => ({ status: 200, body: 'not json' }));
    await expect(
      fetchProviderModels({ provider: 'openai', apiKey: 'key', fetchImpl: notJson.impl }),
    ).rejects.toMatchObject({ kind: 'parse' });

    const empty = fakeFetch(() => ({ status: 200, body: { data: [] } }));
    await expect(
      fetchProviderModels({ provider: 'openai', apiKey: 'key', fetchImpl: empty.impl }),
    ).rejects.toMatchObject({ kind: 'empty' });
  });

  it('turns network failures into a plain message', async () => {
    const impl = (async () => {
      throw new Error('socket closed');
    }) as unknown as typeof fetch;
    await expect(
      fetchProviderModels({ provider: 'openai', apiKey: 'key', fetchImpl: impl, browser: false }),
    ).rejects.toBeInstanceOf(ModelFetchError);
    const error = await fetchProviderModels({
      provider: 'openai',
      apiKey: 'key',
      fetchImpl: impl,
      browser: false,
    }).catch((caught: unknown) => caught);
    expect(modelFetchMessage(error)).toContain('No network');
  });
});
