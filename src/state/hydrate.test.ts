import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import { getMinds, getTableBots, getTableSlots, resetMinds } from './minds';
import { hydrateAppState, resetHydrationForTests } from './hydrate';
import { getArchive, setArchive } from './lastGame';
import { getSettings, resetSettings } from './settings';
import { LEGACY_KEYS, STORAGE_KEYS } from './storage';

const savedWhite = makeBot({ id: 'saved-white', persona: { ...TEST_PERSONA, name: 'Saved White' } });
const savedBlack = makeBot({ id: 'saved-black', persona: { ...TEST_PERSONA, name: 'Saved Black' } });

describe('hydrateAppState', () => {
  beforeEach(async () => {
    resetMinds();
    resetSettings();
    setArchive(null);
    await AsyncStorage.clear();
    resetHydrationForTests();
  });

  it('starts with an empty library and no default minds', async () => {
    await hydrateAppState();
    expect(getMinds()).toEqual([]);
    expect(getTableSlots()).toEqual({ white: null, black: null });
    expect(getTableBots()).toBeNull();
    expect(getSettings().theme).toBe('dark');
  });

  it('loads the saved minds, table, settings and last game', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.minds,
      JSON.stringify([
        { ...savedWhite, side: 'w' },
        { ...savedBlack, side: 'w' },
      ]),
    );
    await AsyncStorage.setItem(
      STORAGE_KEYS.table,
      JSON.stringify({ white: 'saved-white', black: 'saved-black' }),
    );
    await AsyncStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ theme: 'light', speedMs: 400 }),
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

    expect(getMinds()).toHaveLength(2);
    expect(getTableSlots()).toEqual({ white: 'saved-white', black: 'saved-black' });
    expect(getTableBots()?.white.side).toBe('w');
    expect(getTableBots()?.black.side).toBe('b');
    expect(getSettings().theme).toBe('light');
    expect(getSettings().speedMs).toBe(400);
    expect(getArchive()?.result).toBe('Draw.');
  });

  it('drops a table slot that points at a missing mind', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.minds, JSON.stringify([savedWhite]));
    await AsyncStorage.setItem(
      STORAGE_KEYS.table,
      JSON.stringify({ white: 'saved-white', black: 'gone' }),
    );
    await hydrateAppState();
    expect(getTableSlots()).toEqual({ white: 'saved-white', black: null });
  });

  it('clears one slot when the saved table holds the same mind on both sides', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.minds, JSON.stringify([savedWhite]));
    await AsyncStorage.setItem(
      STORAGE_KEYS.table,
      JSON.stringify({ white: 'saved-white', black: 'saved-white' }),
    );
    await hydrateAppState();
    expect(getTableSlots()).toEqual({ white: 'saved-white', black: null });
    expect(getTableBots()).toBeNull();
  });

  it('keeps v1 settings and removes every v1 bot, preset and game', async () => {
    await AsyncStorage.setItem(
      LEGACY_KEYS.settings,
      JSON.stringify({ theme: 'light', speedMs: 1700, costCap: 40 }),
    );
    await AsyncStorage.setItem(LEGACY_KEYS.bots, JSON.stringify({ white: savedWhite, black: savedBlack }));
    await AsyncStorage.setItem(LEGACY_KEYS.presets, JSON.stringify([{ id: 'p1' }]));
    await AsyncStorage.setItem(LEGACY_KEYS.lastGame, JSON.stringify({ moves: [] }));

    await hydrateAppState();

    expect(getSettings().theme).toBe('light');
    expect(getSettings().speedMs).toBe(1800);
    expect(getSettings().costCap).toBe(40);
    expect(getMinds()).toEqual([]);
    expect(getArchive()).toBeNull();
    expect(await AsyncStorage.getItem(LEGACY_KEYS.bots)).toBeNull();
    expect(await AsyncStorage.getItem(LEGACY_KEYS.presets)).toBeNull();
    expect(await AsyncStorage.getItem(LEGACY_KEYS.lastGame)).toBeNull();
    expect(await AsyncStorage.getItem(LEGACY_KEYS.settings)).toBeNull();
    // The migrated settings are saved so they survive a restart after v1 keys are gone.
    expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.settings)) ?? 'null')).toMatchObject({
      theme: 'light',
      speedMs: 1800,
      costCap: 40,
    });
    resetHydrationForTests();
    resetSettings();
    await hydrateAppState();
    expect(getSettings().theme).toBe('light');
    expect(getSettings().costCap).toBe(40);
  });

  it('prefers saved v2 settings over legacy ones', async () => {
    await AsyncStorage.setItem(LEGACY_KEYS.settings, JSON.stringify({ theme: 'light' }));
    await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({ theme: 'system', speedMs: 400 }));
    await hydrateAppState();
    expect(getSettings().theme).toBe('system');
    expect(getSettings().speedMs).toBe(400);
  });

  it('survives broken saved data', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.minds, '{not json');
    await AsyncStorage.setItem(STORAGE_KEYS.table, '"nope"');
    await hydrateAppState();
    expect(getMinds()).toEqual([]);
    expect(getTableSlots()).toEqual({ white: null, black: null });
  });
});
