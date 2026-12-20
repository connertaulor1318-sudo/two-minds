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

describe('desktop local store', () => {
  const values = new Map<string, string>();
  const bridge = {
    isDesktop: true as const,
    storage: {
      getItem: jest.fn(async (key: string) => (values.has(key) ? values.get(key)! : null)),
      setItem: jest.fn(async (key: string, value: string) => {
        values.set(key, value);
      }),
      removeItem: jest.fn(async (key: string) => {
        values.delete(key);
      }),
    },
  };

  beforeEach(async () => {
    values.clear();
    jest.clearAllMocks();
    await AsyncStorage.clear();
    (globalThis as unknown as { twomindsDesktop?: unknown }).twomindsDesktop = bridge;
  });

  afterEach(() => {
    delete (globalThis as unknown as { twomindsDesktop?: unknown }).twomindsDesktop;
  });

  it('uses the desktop bridge with the same storage keys and leaves web storage alone', async () => {
    await saveMinds([{ id: 'm1' }]);
    expect(values.has(STORAGE_KEYS.minds)).toBe(true);
    expect(values.get(STORAGE_KEYS.minds)).toBe(JSON.stringify([{ id: 'm1' }]));
    expect(await AsyncStorage.getItem(STORAGE_KEYS.minds)).toBeNull();
    expect(await loadMinds()).toEqual([{ id: 'm1' }]);

    await saveProviderKey('openrouter', 'sk-desktop');
    expect(values.get('twominds.key.openrouter')).toBe('sk-desktop');
    expect(await hasProviderKey('openrouter')).toBe(true);

    await clearSavedData();
    expect(values.has(STORAGE_KEYS.minds)).toBe(false);
    expect(values.has('twominds.key.openrouter')).toBe(true);
  });

  it('keeps keys and settings when saved data is cleared', async () => {
    await writeStored(STORAGE_KEYS.settings, { theme: 'light' });
    await saveProviderKey('openrouter', 'sk-keep');
    await clearSavedData();
    expect(await readStored(STORAGE_KEYS.settings)).toEqual({ theme: 'light' });
    expect(values.get('twominds.key.openrouter')).toBe('sk-keep');
  });
});
