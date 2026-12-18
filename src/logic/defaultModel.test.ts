import { resolveModel } from './defaultModel';
import { prepareClient } from '../providers';
import { makeBot } from '../testing/fixtures';
import { DEFAULT_SETTINGS, getSettings, resetSettings, updateSettings } from '../state/settings';

const ownBot = () =>
  makeBot({ provider: 'anthropic', model: 'claude-haiku-4-5', baseUrl: 'https://own.example' });

describe('resolveModel', () => {
  it('keeps the character own model when the default model is off', () => {
    const bot = ownBot();
    const resolved = resolveModel(bot, DEFAULT_SETTINGS);
    expect(resolved).toEqual({
      provider: 'anthropic',
      model: 'claude-haiku-4-5',
      baseUrl: 'https://own.example',
      fromDefault: false,
    });
  });

  it('uses the default provider and model when it is on, and does not change the bot', () => {
    const bot = ownBot();
    const before = JSON.stringify(bot);
    const resolved = resolveModel(bot, {
      ...DEFAULT_SETTINGS,
      useDefaultModel: true,
      defaultProvider: 'openai',
      defaultModel: 'gpt-4o-mini',
    });
    expect(resolved).toEqual({
      provider: 'openai',
      model: 'gpt-4o-mini',
      baseUrl: undefined,
      fromDefault: true,
    });
    expect(JSON.stringify(bot)).toBe(before);
  });

  it('uses the default base URL for a custom default provider', () => {
    const resolved = resolveModel(ownBot(), {
      ...DEFAULT_SETTINGS,
      useDefaultModel: true,
      defaultProvider: 'custom',
      defaultModel: 'my-model',
      defaultBaseUrl: 'https://gateway.example/v1',
    });
    expect(resolved.provider).toBe('custom');
    expect(resolved.model).toBe('my-model');
    expect(resolved.baseUrl).toBe('https://gateway.example/v1');
  });
});

describe('prepareClient with the default model', () => {
  beforeEach(() => {
    resetSettings();
  });

  it('gives every character the same default model, old or new', async () => {
    updateSettings({
      useDefaultModel: true,
      defaultProvider: 'openai',
      defaultModel: 'gpt-4o-mini',
      defaultBaseUrl: undefined,
    });
    const seen: string[] = [];
    const loadKey = async (provider: string, side?: string) => {
      seen.push(`${provider}:${side ?? 'shared'}`);
      return provider === 'openai' ? 'sk-test' : null;
    };
    const oldMind = makeBot({ provider: 'anthropic', model: 'claude-haiku-4-5' });
    const newMind = makeBot({ provider: 'mock', model: 'mock-1' });
    const first = await prepareClient(oldMind, () => 0.5, loadKey);
    const second = await prepareClient(newMind, () => 0.5, loadKey);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok) expect(first.client.label).toBe('OpenAI');
    if (second.ok) expect(second.client.label).toBe('OpenAI');
    expect(seen).toEqual(['openai:shared', 'openai:shared']);
    // The saved choices on the characters stay as they were.
    expect(oldMind.provider).toBe('anthropic');
    expect(oldMind.model).toBe('claude-haiku-4-5');
    expect(newMind.provider).toBe('mock');
    expect(newMind.model).toBe('mock-1');
  });

  it('asks for the default model key when it is missing', async () => {
    updateSettings({ useDefaultModel: true, defaultProvider: 'openai', defaultModel: 'gpt-4o-mini' });
    const prepared = await prepareClient(makeBot({ provider: 'mock', model: 'mock-1' }), () => 0.5, async () => null);
    expect(prepared).toEqual({
      ok: false,
      message: 'Add a key for the default model in Settings → Default model.',
    });
  });

  it('goes back to each character own model when the setting is off again', async () => {
    updateSettings({ useDefaultModel: true, defaultProvider: 'openai', defaultModel: 'gpt-4o-mini' });
    updateSettings({ useDefaultModel: false });
    expect(getSettings().useDefaultModel).toBe(false);
    const bot = makeBot({ provider: 'mock', model: 'mock-1' });
    const prepared = await prepareClient(bot, () => 0.5, async () => null);
    expect(prepared.ok).toBe(true);
    if (prepared.ok) expect(prepared.client.id).toContain('mock');
  });
});
