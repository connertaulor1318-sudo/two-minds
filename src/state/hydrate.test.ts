import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeBot, VERA_PERSONA } from '../presets/bots';
import { getBotsState, resetBots } from './bots';
import { hydrateAppState, resetHydrationForTests } from './hydrate';
import { getArchive, setArchive } from './lastGame';
import { getPresets, setPresets } from './presets';
import { getSettings, resetSettings } from './settings';
import { STORAGE_KEYS } from './storage';

const savedWhite = makeBot('w', { ...VERA_PERSONA, name: 'Saved White' });
const savedBlack = makeBot('b', { ...VERA_PERSONA, name: 'Saved Black' });

describe('hydrateAppState', () => {
  beforeEach(async () => {
    resetBots();
    resetSettings();
    setPresets([]);
    setArchive(null);
    await AsyncStorage.clear();
    resetHydrationForTests();
  });

  it('keeps the demo pair on a first launch', async () => {
    await hydrateAppState();
    expect(getBotsState().white.persona.name).toBe('Vera Vandal');
    expect(getBotsState().black.persona.name).toBe('Brother Aldous');
    expect(getSettings().theme).toBe('dark');
  });

  it('loads the saved bots, presets, settings and last game', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.bots,
      JSON.stringify({ white: savedWhite, black: savedBlack }),
    );
    await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({ theme: 'light', speedMs: 400 }));
    await AsyncStorage.setItem(
      STORAGE_KEYS.presets,
      JSON.stringify([{ id: 'p1', name: 'Kept', bot: savedWhite, savedAt: 5 }]),
    );
    await AsyncStorage.setItem(
      STORAGE_KEYS.lastGame,
      JSON.stringify({
        startedAt: 1,
        savedAt: 2,
        status: 'over',
        result: 'Draw.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        moves: [],
        bots: { white: savedWhite, black: savedBlack },
      }),
    );

    await hydrateAppState();

    expect(getBotsState().white.persona.name).toBe('Saved White');
    expect(getBotsState().black.persona.name).toBe('Saved Black');
    expect(getSettings().theme).toBe('light');
    expect(getSettings().speedMs).toBe(400);
    expect(getPresets()).toHaveLength(1);
    expect(getArchive()?.result).toBe('Draw.');
  });

  it('survives broken saved data', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.bots, '{not json');
    await AsyncStorage.setItem(STORAGE_KEYS.presets, '"nope"');
    await hydrateAppState();
    expect(getBotsState().white.persona.name).toBe('Vera Vandal');
    expect(getPresets()).toEqual([]);
  });
});
