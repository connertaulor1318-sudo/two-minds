import { makeBot } from '../testing/fixtures';
import { generateProfile } from '../logic/profileAI';
import { runSelectedSheet } from '../logic/selectedSheet';
import { buildClient, loadProviderKey } from '../providers';
import { chooseHelperProvider, loadHelper, saveHelper } from './helperModels';
import { currentPicker } from './profilePicker';
import * as settings from './settings';

jest.mock('../providers/keys', () => ({ loadProviderKey: jest.fn(async () => 'test') }));
jest.mock('../providers/registry', () => ({
  buildClient: jest.fn(() => ({ completeText: async () => '{"banner":"Hello"}' })),
}));

const bot = makeBot();
const custom = { provider: 'custom', model: 'editor', baseUrl: 'https://example.org' } as const;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  settings.resetSettings();
});

test('unset and incomplete choices require selection; each action persists independently', async () => {
  settings.updateSettings({ useDefaultModel: true, defaultModel: 'character' });
  expect(await loadHelper('format')).toBeNull();
  await saveHelper('format', { ...custom, baseUrl: '' });
  expect(await loadHelper('format')).toBeNull();
  await saveHelper('format', custom);
  await saveHelper('improve', { provider: 'openai', model: 'writer' });
  await saveHelper('regenerate', { provider: 'gemini', model: 'profile' });
  expect(settings.getSettings().defaultModel).toBe('character');
  settings.updateSettings({ defaultModel: 'changed' });
  expect(await loadHelper('format')).toEqual(custom);
  expect((await loadHelper('improve'))?.model).toBe('writer');
  expect((await loadHelper('regenerate'))?.model).toBe('profile');

  await saveHelper('format', { provider: 'openai', model: 'gpt-test', modelName: 'GPT Test' });
  expect(await loadHelper('format')).toEqual({
    provider: 'openai',
    model: 'gpt-test',
    modelName: 'GPT Test',
    baseUrl: undefined,
  });
});

test.each(['format', 'improve', 'regenerate'] as const)('%s ignores character settings', async action => {
  const read = jest.spyOn(settings, 'getSettings');
  if (action === 'regenerate') {
    const pending = generateProfile(bot);
    currentPicker()?.finish(custom);
    await pending;
  } else {
    await runSelectedSheet(bot, action, { persona: bot.persona }, custom);
  }
  expect(read).not.toHaveBeenCalled();
  expect(loadProviderKey).toHaveBeenCalledWith('custom', bot.side);
  expect(buildClient).toHaveBeenCalledWith(expect.objectContaining(custom));
});

test('picking the same helper provider keeps the typed model and base URL; a new provider clears the model', () => {
  expect(chooseHelperProvider(custom, 'custom')).toBe(custom);
  expect(chooseHelperProvider(custom, 'openai')).toEqual({
    provider: 'openai',
    model: '',
    baseUrl: undefined,
  });
  expect(chooseHelperProvider(null, 'custom', 'https://example.org')).toEqual({
    provider: 'custom',
    model: '',
    baseUrl: 'https://example.org',
  });
});

test('a missing key for the selected helper provider gives a key message, not a model error', async () => {
  (loadProviderKey as jest.Mock).mockResolvedValueOnce(null);
  const result = await runSelectedSheet(bot, 'format', { persona: bot.persona }, custom);
  expect(result).toEqual({ ok: false, error: 'Add a key for the selected provider in Settings.' });
});

test('cancelling regeneration keeps the profile and skips the provider', async () => {
  const pending = generateProfile(bot);
  currentPicker()?.finish(null);
  expect((await pending).profile).toBe(bot.profile);
  expect(loadProviderKey).not.toHaveBeenCalled();
});
