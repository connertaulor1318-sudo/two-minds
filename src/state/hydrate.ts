import { setBotsState } from './bots';
import { setArchive } from './lastGame';
import { setPresets } from './presets';
import { sanitizeArchive, sanitizeBots, sanitizePresets, sanitizeSettings } from './serialize';
import { setSettings } from './settings';
import { loadBots, loadLastGame, loadPresets, loadSettings } from './storage';

let hydrated = false;

/**
 * Read the saved bots, presets, settings and last game once, at start.
 * Until this finishes the app shows a short loading line, so every screen
 * opens on the saved data and not on the demo pair.
 */
export async function hydrateAppState(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const [bots, settings, presets, game] = await Promise.all([
      loadBots(),
      loadSettings(),
      loadPresets(),
      loadLastGame(),
    ]);
    if (settings) setSettings(sanitizeSettings(settings));
    const savedBots = sanitizeBots(bots);
    if (savedBots) setBotsState(savedBots);
    setPresets(sanitizePresets(presets));
    setArchive(sanitizeArchive(game));
  } catch {
    // Broken saved data must never stop the app. The demo pair stays.
  }
}

export const isHydrated = (): boolean => hydrated;

/** Tests call this to load the saved data again. */
export function resetHydrationForTests(): void {
  hydrated = false;
}
