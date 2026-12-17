import AsyncStorage from '@react-native-async-storage/async-storage';
import { hasProviderKey, saveProviderKey } from '../providers/keys';
import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import {
  LEGACY_KEYS,
  STORAGE_KEYS,
  clearLegacyData,
  clearSavedData,
  loadMinds,
  readStored,
  saveMinds,
  saveTable,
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

  it('saves and loads the minds', async () => {
    const minds = [makeBot({ id: 'm1', persona: { ...TEST_PERSONA, name: 'Kept' } })];
    await saveMinds(minds);
    const loaded = (await loadMinds()) as { id: string; persona: { name: string } }[];
    expect(loaded[0].persona.name).toBe('Kept');
  });

  it('clears saved data but leaves keys and settings alone', async () => {
    const bots = [makeBot()];
    await saveMinds(bots);
    await writeStored(STORAGE_KEYS.archived, bots);
    await saveTable({ white: 'm1', black: null });
    await writeStored(STORAGE_KEYS.settings, { theme: 'light' });
    await saveProviderKey('openrouter', 'sk-test-key');

    await clearSavedData();

    expect(await loadMinds()).toBeNull();
    expect(await readStored(STORAGE_KEYS.archived)).toBeNull();
    expect(await readStored(STORAGE_KEYS.lastGame)).toBeNull();
    expect(await readStored(STORAGE_KEYS.table)).toBeNull();
    expect(await readStored(STORAGE_KEYS.settings)).toEqual({ theme: 'light' });
    expect(await hasProviderKey('openrouter')).toBe(true);
  });

  it('clears every legacy v1 key', async () => {
    for (const key of Object.values(LEGACY_KEYS)) await writeStored(key, { old: true });
    await writeStored(STORAGE_KEYS.minds, []);
    await clearLegacyData();
    for (const key of Object.values(LEGACY_KEYS)) {
      expect(await AsyncStorage.getItem(key)).toBeNull();
    }
    expect(await AsyncStorage.getItem(STORAGE_KEYS.minds)).toBe('[]');
  });
});
