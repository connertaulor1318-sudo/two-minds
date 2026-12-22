import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  MODEL_CACHE_TTL_MS,
  hashScope,
  isModelCacheFresh,
  loadModelCache,
  modelCacheKey,
  modelCacheScope,
  saveModelCache,
} from './modelCache';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('model cache identity', () => {
  it('scopes by provider and key, and by base URL for custom endpoints', () => {
    expect(modelCacheScope('openai', 'key-a')).not.toBe(modelCacheScope('openai', 'key-b'));
    expect(modelCacheScope('openai', 'key-a')).not.toBe(modelCacheScope('anthropic', 'key-a'));
    expect(modelCacheScope('custom', 'key-a', 'https://one.example/v1')).not.toBe(
      modelCacheScope('custom', 'key-a', 'https://two.example/v1'),
    );
    expect(modelCacheScope('custom', 'key-a', 'https://one.example/v1/')).toBe(
      modelCacheScope('custom', 'key-a', 'https://one.example/v1'),
    );
    expect(modelCacheScope('openai', 'key-a', 'https://ignored.example')).toBe(
      modelCacheScope('openai', 'key-a'),
    );
  });

  it('never puts the raw key into the cache key name', () => {
    const storageKey = modelCacheKey('openai', 'sk-secret-value');
    expect(storageKey).not.toContain('sk-secret-value');
    expect(storageKey).toContain('twominds.v4.models.openai.');
    expect(hashScope('same')).toBe(hashScope('same'));
    expect(hashScope('same')).toHaveLength(16);
  });
});

describe('model cache storage', () => {
  it('saves and loads a list, and rejects junk or wrong base URLs', async () => {
    const models = [
      { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat', company: 'DeepSeek' },
      { id: 'openai/gpt-4o', name: 'GPT-4o', company: 'OpenAI' },
    ];
    await saveModelCache(
      {
        version: 1,
        provider: 'custom',
        baseUrl: 'https://gateway.example/v1',
        fetchedAt: 1234,
        models,
      },
      'c-key',
    );
    const loaded = await loadModelCache('custom', 'c-key', 'https://gateway.example/v1/');
    expect(loaded?.models).toEqual(models);
    expect(loaded?.fetchedAt).toBe(1234);
    expect(await loadModelCache('custom', 'c-key', 'https://other.example/v1')).toBeNull();
    expect(await loadModelCache('custom', 'other-key', 'https://gateway.example/v1')).toBeNull();

    const storageKey = modelCacheKey('openai', 'sk-test');
    await AsyncStorage.setItem(storageKey, JSON.stringify({ provider: 'openai', fetchedAt: 'x', models: [] }));
    expect(await loadModelCache('openai', 'sk-test')).toBeNull();
    await AsyncStorage.setItem(
      storageKey,
      JSON.stringify({
        provider: 'anthropic',
        fetchedAt: 1,
        models: [{ id: 'a', name: 'A', company: 'A' }],
      }),
    );
    expect(await loadModelCache('openai', 'sk-test')).toBeNull();
  });

  it('keeps only valid model rows', async () => {
    const storageKey = modelCacheKey('openai', 'sk-test');
    await AsyncStorage.setItem(
      storageKey,
      JSON.stringify({
        provider: 'openai',
        fetchedAt: 99,
        models: [
          { id: 'gpt-x', name: 'GPT X', company: 'OpenAI' },
          { id: '', name: 'Bad', company: 'OpenAI' },
          { id: 'no-company', name: 'No Company' },
          'junk',
        ],
      }),
    );
    const loaded = await loadModelCache('openai', 'sk-test');
    expect(loaded?.models).toEqual([{ id: 'gpt-x', name: 'GPT X', company: 'OpenAI' }]);
  });
});

describe('cache freshness', () => {
  it('is fresh for less than the TTL, then stale', () => {
    const now = 1_000_000_000;
    expect(isModelCacheFresh(now, now)).toBe(true);
    expect(isModelCacheFresh(now - MODEL_CACHE_TTL_MS + 1, now)).toBe(true);
    expect(isModelCacheFresh(now - MODEL_CACHE_TTL_MS, now)).toBe(false);
    expect(isModelCacheFresh(now + 1000, now)).toBe(false);
    expect(isModelCacheFresh(0, now)).toBe(false);
  });
});
