import { setMindsState, setTableState, validTable } from './minds';
import { setArchivedState } from './archived';
import { setArchive } from './lastGame';
import { setHistoryState } from './history';
import { setPausedState } from './paused';
import { setTournamentsState } from './tournaments';
import {
  sanitizeArchive,
  sanitizeArchivedMinds,
  sanitizeHistory,
  sanitizeMinds,
  sanitizePausedGames,
  sanitizeSettings,
  sanitizeTable,
  sanitizeTournaments,
} from './serialize';
import { setSettings } from './settings';
import {
  clearLegacyData,
  loadArchivedMinds,
  loadHistory,
  loadLastGame,
  loadLegacySettings,
  loadMinds,
  loadPaused,
  loadSettings,
  loadTable,
  loadTournaments,
  saveSettings,
} from './storage';

import { loadPlayer } from './player';

let hydrated = false;

/**
 * Read the saved minds, table, settings, last game, paused games, tournaments
 * and history once, at start.
 * On the first v2 launch, v1 settings are kept and the v1 bots, presets and
 * last game are removed: they held the old pre-made characters.
 */
export async function hydrateAppState(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const [
      savedSettings,
      legacySettings,
      savedMinds,
      savedTable,
      savedGame,
      savedPaused,
      savedTournaments,
      savedHistory,
      savedArchived,
    ] = await Promise.all([
      loadSettings(),
      loadLegacySettings(),
      loadMinds(),
      loadTable(),
      loadLastGame(),
      loadPaused(),
      loadTournaments(),
      loadHistory(),
      loadArchivedMinds(),
      loadPlayer(),
    ]);

    if (savedSettings) setSettings(sanitizeSettings(savedSettings));
    else if (legacySettings) {
      const migrated = sanitizeSettings(legacySettings);
      setSettings(migrated);
      // Keep the migrated v1 settings before the v1 keys are removed below.
      await saveSettings(migrated);
    }

    const minds = sanitizeMinds(savedMinds);
    setMindsState(minds);
    // A mind can only live in one list. The active library wins.
    const activeIds = new Set(minds.map((mind) => mind.id));
    setArchivedState(sanitizeArchivedMinds(savedArchived).filter((mind) => !activeIds.has(mind.id)));
    setTableState(validTable(sanitizeTable(savedTable), minds));
    setArchive(sanitizeArchive(savedGame));
    const paused = sanitizePausedGames(savedPaused);
    setPausedState(paused);
    setTournamentsState(sanitizeTournaments(savedTournaments));
    setHistoryState(sanitizeHistory(savedHistory));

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
