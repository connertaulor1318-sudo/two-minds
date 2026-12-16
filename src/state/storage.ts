import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Everything that survives a restart, except keys.
 * Keys stay in the system secure storage (see src/providers/keys.ts).
 * v2 uses its own namespace. The v1 namespace is read once for settings, then removed.
 */
export const STORAGE_KEYS = {
  minds: 'twominds.v2.minds',
  table: 'twominds.v2.table',
  settings: 'twominds.v2.settings',
  lastGame: 'twominds.v2.lastgame',
} as const;

/** The v1 keys. They held the removed pre-made characters and old screens. */
export const LEGACY_KEYS = {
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

/** Clear the saved minds, the table and the last game. Settings and keys are not touched. */
export async function clearSavedData(): Promise<void> {
  await Promise.all([
    removeStored(STORAGE_KEYS.minds),
    removeStored(STORAGE_KEYS.table),
    removeStored(STORAGE_KEYS.lastGame),
  ]);
}

/** Delete every v1 key once. The old bots, presets and game are not carried over. */
export async function clearLegacyData(): Promise<void> {
  await Promise.all(Object.values(LEGACY_KEYS).map((key) => removeStored(key)));
}

/* Typed helpers. The shapes are checked in src/state/serialize.ts on load. */

export const saveMinds = (value: unknown): Promise<void> => writeStored(STORAGE_KEYS.minds, value);
export const loadMinds = (): Promise<unknown | null> => readStored(STORAGE_KEYS.minds);

export const saveTable = (value: unknown): Promise<void> => writeStored(STORAGE_KEYS.table, value);
export const loadTable = (): Promise<unknown | null> => readStored(STORAGE_KEYS.table);

export const saveSettings = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.settings, value);
export const loadSettings = (): Promise<unknown | null> => readStored(STORAGE_KEYS.settings);

export const saveLastGame = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.lastGame, value);
export const loadLastGame = (): Promise<unknown | null> => readStored(STORAGE_KEYS.lastGame);

export const loadLegacySettings = (): Promise<unknown | null> =>
  readStored(LEGACY_KEYS.settings);
