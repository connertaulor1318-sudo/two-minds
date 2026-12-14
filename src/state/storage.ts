import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Everything that survives a restart, except keys.
 * Keys stay in the system secure storage (see src/providers/keys.ts).
 */
export const STORAGE_KEYS = {
  bots: 'twominds.bots.v1',
  settings: 'twominds.settings.v1',
  presets: 'twominds.presets.v1',
  lastGame: 'twominds.lastgame.v1',
} as const;

export async function readStored<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeStored(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full disk or a broken store must not stop the game.
  }
}

export async function removeStored(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Nothing to do: the value is gone from the app's memory anyway.
  }
}

/** Clear the saved bots, presets and last game. Keys are not touched. */
export async function clearSavedData(): Promise<void> {
  await Promise.all([
    removeStored(STORAGE_KEYS.bots),
    removeStored(STORAGE_KEYS.presets),
    removeStored(STORAGE_KEYS.lastGame),
  ]);
}

/* Typed helpers. The shapes are checked in src/state/serialize.ts on load. */

export const saveBots = (value: unknown): Promise<void> => writeStored(STORAGE_KEYS.bots, value);
export const loadBots = (): Promise<unknown | null> => readStored(STORAGE_KEYS.bots);

export const saveSettings = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.settings, value);
export const loadSettings = (): Promise<unknown | null> => readStored(STORAGE_KEYS.settings);

export const savePresets = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.presets, value);
export const loadPresets = (): Promise<unknown | null> => readStored(STORAGE_KEYS.presets);

export const saveLastGame = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.lastGame, value);
export const loadLastGame = (): Promise<unknown | null> => readStored(STORAGE_KEYS.lastGame);

