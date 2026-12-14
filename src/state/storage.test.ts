import AsyncStorage from '@react-native-async-storage/async-storage';
import { hasProviderKey, saveProviderKey } from '../providers/keys';
import { makeBot, VERA_PERSONA } from '../presets/bots';
import {
  STORAGE_KEYS,
  clearSavedData,
  loadBots,
  readStored,
  saveBots,
  writeStored,
} from './storage';

describe('storage helpers', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('writes and reads JSON', async () => {
    await writeStored('twominds.test', { a: 1, b: ['x'] });
    expect(await readStored('twominds.test')).toEqual({ a: 1, b: ['x'] });
  });

  it('returns null for broken JSON and missing values', async () => {
    await AsyncStorage.setItem('twominds.test', '{not json');
    expect(await readStored('twominds.test')).toBeNull();
    expect(await readStored('twominds.missing')).toBeNull();
  });

  it('saves and loads the bots', async () => {
    const bots = { white: makeBot('w', VERA_PERSONA), black: makeBot('b', VERA_PERSONA) };
    await saveBots(bots);
    const loaded = (await loadBots()) as { white: { persona: { name: string } } };
    expect(loaded.white.persona.name).toBe(VERA_PERSONA.name);
  });

  it('clears saved data but leaves keys and settings alone', async () => {
    const bots = { white: makeBot('w', VERA_PERSONA), black: makeBot('b', VERA_PERSONA) };
    await saveBots(bots);
    await writeStored(STORAGE_KEYS.presets, [{ id: 'x' }]);
    await writeStored(STORAGE_KEYS.lastGame, { moves: [] });
    await writeStored(STORAGE_KEYS.settings, { theme: 'light' });
    await saveProviderKey('openrouter', 'sk-test-key');

    await clearSavedData();

    expect(await loadBots()).toBeNull();
    expect(await readStored(STORAGE_KEYS.presets)).toBeNull();
    expect(await readStored(STORAGE_KEYS.lastGame)).toBeNull();
    expect(await readStored(STORAGE_KEYS.settings)).toEqual({ theme: 'light' });
    expect(await hasProviderKey('openrouter')).toBe(true);
  });
});


