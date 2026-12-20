import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDesktopBridge } from './desktop';

/**
 * Everything that survives a restart, except keys.
 * Keys stay in the system secure storage (see src/providers/keys.ts).
 * v2 uses its own namespace. The v1 namespace is read once for settings, then removed.
 * v3 adds paused games, tournaments, game history and archived minds. Old v2 mind data stays where it is.
 */
export const STORAGE_KEYS = {
  minds: 'twominds.v2.minds',
  table: 'twominds.v2.table',
  settings: 'twominds.v2.settings',
  lastGame: 'twominds.v2.lastgame',
  paused: 'twominds.v3.paused',
  tournaments: 'twominds.v3.tournaments',
  history: 'twominds.v3.history',
  archived: 'twominds.v3.archived',
} as const;

/** The v1 keys. They held the removed pre-made characters and old screens. */
export const LEGACY_KEYS = {
  bots: 'twominds.bots.v1',
  settings: 'twominds.settings.v1',
  presets: 'twominds.presets.v1',
  lastGame: 'twominds.lastgame.v1',
} as const;

/** On the desktop shell, data goes to the app's own local store file with the same keys. */
export async function readStored<T>(key: string): Promise<T | null> {
  try {
    const bridge = getDesktopBridge();
    const raw = bridge ? await bridge.storage.getItem(key) : await AsyncStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeStored(key: string, value: unknown): Promise<void> {
  try {
    const bridge = getDesktopBridge();
    if (bridge) await bridge.storage.setItem(key, JSON.stringify(value));
    else await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full disk or a broken store must not stop the game.
  }
}

export async function removeStored(key: string): Promise<void> {
  try {
    const bridge = getDesktopBridge();
    if (bridge) await bridge.storage.removeItem(key);
    else await AsyncStorage.removeItem(key);
  } catch {
    // Nothing to do: the value is gone from the app's memory anyway.
  }
}

/** Clear the saved minds, archive, table, last game, paused games, tournaments and history. Settings and keys stay. */
export async function clearSavedData(): Promise<void> {
  await Promise.all([
    removeStored(STORAGE_KEYS.minds),
    removeStored(STORAGE_KEYS.archived),
    removeStored(STORAGE_KEYS.table),
    removeStored(STORAGE_KEYS.lastGame),
    removeStored(STORAGE_KEYS.paused),
    removeStored(STORAGE_KEYS.tournaments),
    removeStored(STORAGE_KEYS.history),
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

export const savePaused = (value: unknown): Promise<void> => writeStored(STORAGE_KEYS.paused, value);
export const loadPaused = (): Promise<unknown | null> => readStored(STORAGE_KEYS.paused);

export const saveTournaments = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.tournaments, value);
export const loadTournaments = (): Promise<unknown | null> => readStored(STORAGE_KEYS.tournaments);

export const saveHistory = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.history, value);
export const loadHistory = (): Promise<unknown | null> => readStored(STORAGE_KEYS.history);

export const saveArchivedMinds = (value: unknown): Promise<void> =>
  writeStored(STORAGE_KEYS.archived, value);
export const loadArchivedMinds = (): Promise<unknown | null> =>
  readStored(STORAGE_KEYS.archived);

export const loadLegacySettings = (): Promise<unknown | null> =>
  readStored(LEGACY_KEYS.settings);
