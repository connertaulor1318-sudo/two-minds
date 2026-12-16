import { setMindsState, setTableState, validTable } from './minds';
import { setArchive } from './lastGame';
import { sanitizeArchive, sanitizeMinds, sanitizeSettings, sanitizeTable } from './serialize';
import { setSettings } from './settings';
import {
  clearLegacyData,
  loadLastGame,
  loadLegacySettings,
  loadMinds,
  loadSettings,
  loadTable,
} from './storage';

let hydrated = false;

/**
 * Read the saved minds, table, settings and last game once, at start.
 * On the first v2 launch, v1 settings are kept and the v1 bots, presets and
 * last game are removed: they held the old pre-made characters.
 */
export async function hydrateAppState(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const [savedSettings, legacySettings, savedMinds, savedTable, savedGame] = await Promise.all([
      loadSettings(),
      loadLegacySettings(),
      loadMinds(),
      loadTable(),
      loadLastGame(),
    ]);

    if (savedSettings) setSettings(sanitizeSettings(savedSettings));
    else if (legacySettings) setSettings(sanitizeSettings(legacySettings));

    const minds = sanitizeMinds(savedMinds);
    setMindsState(minds);
    setTableState(validTable(sanitizeTable(savedTable), minds));
    setArchive(sanitizeArchive(savedGame));

    await clearLegacyData();
  } catch {
    // Broken saved data must never stop the app. It opens with an empty library.
  }
}

export const isHydrated = (): boolean => hydrated;

/** Tests call this to load the saved data again. */
export function resetHydrationForTests(): void {
  hydrated = false;
}
