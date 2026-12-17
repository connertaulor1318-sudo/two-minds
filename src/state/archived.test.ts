import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import type { Bot } from '../types/bot';
import type { GameArchive } from '../types/archive';
import { getMind, getMinds, getTableSlots, resetMinds, setSlot, upsertMind } from './minds';
import {
  archiveMind,
  burnMind,
  getArchivedMind,
  getArchivedMinds,
  resetArchived,
  restoreMind,
} from './archived';
import { getPausedGames, resetPaused, savePausedGame } from './paused';
import { getTournaments, resetTournaments, upsertTournament } from './tournaments';
import { addHistory, clearHistory, getHistory, resetHistoryForTests } from './history';
import { getArchive, setArchive } from './lastGame';
import { STORAGE_KEYS } from './storage';
import { hydrateAppState, resetHydrationForTests } from './hydrate';
import { GameEngine } from '../logic/engine';
import { createTournament } from '../logic/tournament';

function mind(id: string, name: string, elo = 1200): Bot {
  return makeBot({
    id,
    persona: { ...TEST_PERSONA, name },
    elo,
    profile: { ...makeBot().profile, title: `Title of ${name}`, banner: 'frost' },
  });
}

function gameBetween(a: Bot, b: Bot): GameArchive {
  return {
    startedAt: 1,
    savedAt: 2,
    status: 'playing',
    result: null,
    winner: null,
    resigned: null,
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    callCount: 0,
    speedMs: 900,
    moves: [],
    bots: { white: { ...a, side: 'w' }, black: { ...b, side: 'b' } },
    postGame: null,
  };
}

async function seed() {
  resetMinds();
  resetArchived();
  resetPaused();
  resetTournaments();
  resetHistoryForTests();
  setArchive(null);
  await AsyncStorage.clear();
}

describe('archive and restore minds', () => {
  beforeEach(seed);

  it('keeps the v2 minds key and stores archived minds under the v3 key', () => {
    expect(STORAGE_KEYS.minds).toBe('twominds.v2.minds');
    expect(STORAGE_KEYS.archived).toBe('twominds.v3.archived');
  });

  it('moves a mind out of the active library and keeps its data in the archive', async () => {
    const a = mind('a', 'Alpha', 1320);
    const b = mind('b', 'Beta');
    upsertMind(a);
    upsertMind(b);
    setSlot('w', 'a');

    const moved = archiveMind('a');

    expect(moved?.id).toBe('a');
    expect(getMinds().map((item) => item.id)).toEqual(['b']);
    expect(getMind('a')).toBeNull();
    expect(getArchivedMinds()).toHaveLength(1);
    expect(getArchivedMind('a')?.persona.name).toBe('Alpha');
    expect(getArchivedMind('a')?.elo).toBe(1320);
    expect(getArchivedMind('a')?.profile.title).toBe('Title of Alpha');
    expect(getTableSlots()).toEqual({ white: null, black: null });
    expect(getArchivedMind('b')).toBeNull();

    const stored = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.archived)) ?? '[]') as Bot[];
    expect(stored.map((item) => item.id)).toEqual(['a']);
    const active = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.minds)) ?? '[]') as Bot[];
    expect(active.map((item) => item.id)).toEqual(['b']);
  });

  it('restores an archived mind back to the active library', async () => {
    const a = mind('a', 'Alpha', 1250);
    upsertMind(a);
    archiveMind('a');

    const restored = restoreMind('a');

    expect(restored?.persona.name).toBe('Alpha');
    expect(getArchivedMinds()).toEqual([]);
    expect(getMinds().map((item) => item.id)).toEqual(['a']);
    expect(getMind('a')?.elo).toBe(1250);
    expect(getMind('a')?.profile.title).toBe('Title of Alpha');
    expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.archived)) ?? '[]')).toEqual([]);
  });

  it('hides archived minds from active lists and tournament pairing', () => {
    const a = mind('a', 'Alpha');
    const b = mind('b', 'Beta');
    const c = mind('c', 'Gamma');
    const d = mind('d', 'Delta');
    for (const item of [a, b, c, d]) upsertMind(item);
    archiveMind('a');

    const active = getMinds();
    expect(active.some((item) => item.id === 'a')).toBe(false);
    expect(getArchivedMinds().some((item) => item.id === 'a')).toBe(true);

    const tournament = createTournament({
      name: 'No Archive Cup',
      format: 'roundRobin',
      players: active.map((item) => ({ id: item.id, name: item.persona.name, elo: item.elo })),
    });
    expect(tournament).not.toBeNull();
    expect(tournament?.players.some((player) => player.id === 'a')).toBe(false);
    expect(
      tournament?.games.some((game) => game.whiteId === 'a' || game.blackId === 'a'),
    ).toBe(false);
  });

  it('cleans up an unfinished tournament and paused game when a mind is archived', () => {
    const a = mind('a', 'Alpha');
    const b = mind('b', 'Beta');
    const c = mind('c', 'Gamma');
    for (const item of [a, b, c]) upsertMind(item);

    const engine = new GameEngine({ white: { ...a, side: 'w' }, black: { ...b, side: 'b' } });
    savePausedGame({
      id: 'paused-1',
      kind: 'table',
      savedAt: 1,
      startedAt: 1,
      whiteName: a.persona.name,
      blackName: b.persona.name,
      whiteId: a.id,
      blackId: b.id,
      moves: 0,
      elapsedMs: 0,
      auto: false,
      state: engine.exportState(),
    });
    const tournament = createTournament({
      name: 'Cup',
      format: 'roundRobin',
      players: [a, b, c].map((item) => ({ id: item.id, name: item.persona.name, elo: item.elo })),
    });
    upsertTournament(tournament!);

    archiveMind('a');

    expect(getPausedGames()).toEqual([]);
    expect(getTournaments()).toEqual([]);
  });
});

describe('burn a mind', () => {
  beforeEach(seed);

  it('deletes an active mind, its profile, Elo and history entries tied to it', async () => {
    const a = mind('a', 'Alpha', 1400);
    const b = mind('b', 'Beta');
    const c = mind('c', 'Gamma');
    for (const item of [a, b, c]) upsertMind(item);
    setSlot('w', 'a');
    setSlot('b', 'b');

    addHistory({
      id: 'h1',
      at: 1,
      whiteId: 'a',
      blackId: 'b',
      whiteName: 'Alpha',
      blackName: 'Beta',
      winner: 'w',
      result: 'White wins.',
      whiteEloBefore: 1400,
      blackEloBefore: 1200,
      whiteEloAfter: 1416,
      blackEloAfter: 1184,
    });
    addHistory({
      id: 'h2',
      at: 2,
      whiteId: 'b',
      blackId: 'c',
      whiteName: 'Beta',
      blackName: 'Gamma',
      winner: 'b',
      result: 'Black wins.',
      whiteEloBefore: 1184,
      blackEloBefore: 1200,
      whiteEloAfter: 1168,
      blackEloAfter: 1216,
    });
    setArchive(gameBetween(a, b));

    const engine = new GameEngine({ white: { ...a, side: 'w' }, black: { ...b, side: 'b' } });
    savePausedGame({
      id: 'paused-a',
      kind: 'table',
      savedAt: 1,
      startedAt: 1,
      whiteName: a.persona.name,
      blackName: b.persona.name,
      whiteId: a.id,
      blackId: b.id,
      moves: 0,
      elapsedMs: 0,
      auto: false,
      state: engine.exportState(),
    });
    const tournament = createTournament({
      name: 'Cup',
      format: 'roundRobin',
      players: [a, b, c].map((item) => ({ id: item.id, name: item.persona.name, elo: item.elo })),
    });
    upsertTournament(tournament!);

    expect(burnMind('a')).toBe(true);

    expect(getMind('a')).toBeNull();
    expect(getMinds().map((item) => item.id).sort()).toEqual(['b', 'c']);
    expect(getTableSlots()).toEqual({ white: null, black: 'b' });
    expect(getHistory().map((game) => game.id)).toEqual(['h2']);
    expect(getPausedGames()).toEqual([]);
    expect(getTournaments()).toEqual([]);
    expect(getArchive()).toBeNull();
    expect(await AsyncStorage.getItem(STORAGE_KEYS.lastGame)).toBeNull();
  });

  it('burns an archived mind and removes it from the archive store', async () => {
    const a = mind('a', 'Alpha');
    const b = mind('b', 'Beta');
    upsertMind(a);
    upsertMind(b);
    archiveMind('a');

    expect(burnMind('a')).toBe(true);

    expect(getArchivedMinds()).toEqual([]);
    expect(getMind('a')).toBeNull();
    expect(getMinds().map((item) => item.id)).toEqual(['b']);
    expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.archived)) ?? '[]')).toEqual([]);
  });

  it('ignores an unknown mind', () => {
    expect(burnMind('ghost')).toBe(false);
  });
});

describe('archive hydration', () => {
  beforeEach(async () => {
    await seed();
    resetHydrationForTests();
  });

  it('keeps v2 active minds and loads archived minds from the v3 key', async () => {
    const active = mind('saved-white', 'Saved White');
    const archived = mind('saved-old', 'Saved Old', 1333);
    const duplicate = mind('saved-white', 'Duplicate White');
    await AsyncStorage.setItem(STORAGE_KEYS.minds, JSON.stringify([active]));
    await AsyncStorage.setItem(STORAGE_KEYS.archived, JSON.stringify([archived, duplicate, 'junk']));

    await hydrateAppState();

    expect(getMinds().map((item) => item.id)).toEqual(['saved-white']);
    expect(getArchivedMinds().map((item) => item.id)).toEqual(['saved-old']);
    expect(getArchivedMind('saved-old')?.elo).toBe(1333);
  });

  it('starts with an empty archive when the v3 key is missing', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.minds, JSON.stringify([mind('a', 'Alpha')]));
    await hydrateAppState();
    expect(getArchivedMinds()).toEqual([]);
  });
});
