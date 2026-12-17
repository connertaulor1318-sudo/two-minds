import { setMindsState, setTableState, validTable } from './minds';
import { setArchive } from './lastGame';
import { setHistoryState } from './history';
import { setPausedState } from './paused';
import { setTournamentsState } from './tournaments';
import {
  sanitizeArchive,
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
  loadHistory,
  loadLastGame,
  loadLegacySettings,
  loadMinds,
  loadPaused,
  loadSettings,
  loadTable,
  loadTournaments,
} from './storage';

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
    ] = await Promise.all([
      loadSettings(),
      loadLegacySettings(),
      loadMinds(),
      loadTable(),
      loadLastGame(),
      loadPaused(),
      loadTournaments(),
      loadHistory(),
    ]);

    if (savedSettings) setSettings(sanitizeSettings(savedSettings));
    else if (legacySettings) setSettings(sanitizeSettings(legacySettings));

    const minds = sanitizeMinds(savedMinds);
    setMindsState(minds);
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
