import AsyncStorage from '@react-native-async-storage/async-storage';
import { difficultyFor } from '../logic/difficulty';
import {
  createMind,
  deleteMind,
  duplicateMind,
  getMind,
  getMinds,
  getTableBots,
  getTableSlots,
  recordGameResult,
  recordTableResult,
  resetMinds,
  setSlot,
  setTableState,
  swapSlots,
  updateMind,
  upsertMind,
  validTable,
} from './minds';

function mind(name: string, id: string) {
  return createMind({ id, persona: { ...createMind().persona, name } });
}

describe('the minds library and the table', () => {
  beforeEach(async () => {
    resetMinds();
    await AsyncStorage.clear();
  });

  it('starts empty, with no default minds and no table', () => {
    expect(getMinds()).toEqual([]);
    expect(getTableSlots()).toEqual({ white: null, black: null });
    expect(getTableBots()).toBeNull();
  });

  it('creates a mind with neutral defaults and no name', () => {
    const mind = createMind();
    expect(mind.persona.name).toBe('');
    expect(mind.provider).toBe('mock');
    expect(mind.model).toBe('mock-1');
    expect(mind.difficulty.preset).toBe('club');
    expect(mind.avatar).toEqual({ kind: 'monogram', color: 'blue' });
    expect(mind.id.startsWith('mind-')).toBe(true);
    expect(mind.record).toEqual({ games: 0, wins: 0, losses: 0, draws: 0 });
    expect(mind.elo).toBe(1200);
    expect(mind.temperature).toBe(0.9);
    expect(mind.profile.banner).toBe('dusk');
  });

  it('adds, updates and keeps one mind per id', () => {
    upsertMind(mind('Alpha', 'a'));
    upsertMind(mind('Beta', 'b'));
    upsertMind(createMind({ id: 'a', persona: { ...createMind().persona, name: 'Alpha Two' } }));
    expect(getMinds()).toHaveLength(2);
    expect(getMind('a')?.persona.name).toBe('Alpha Two');
    updateMind('b', { provider: 'openrouter', model: 'some/model' });
    expect(getMind('b')?.provider).toBe('openrouter');
  });

  it('puts minds on White and Black and builds the table bots', () => {
    upsertMind(mind('Light', 'a'));
    upsertMind(mind('Night', 'b'));
    setSlot('w', 'a');
    setSlot('b', 'b');
    const bots = getTableBots();
    expect(bots?.white.persona.name).toBe('Light');
    expect(bots?.white.side).toBe('w');
    expect(bots?.black.persona.name).toBe('Night');
    expect(bots?.black.side).toBe('b');
  });

  it('ignores a slot id that is not in the library', () => {
    setSlot('w', 'ghost');
    expect(getTableSlots().white).toBeNull();
  });

  it('swaps the two slots', () => {
    upsertMind(mind('Light', 'a'));
    upsertMind(mind('Night', 'b'));
    setSlot('w', 'a');
    setSlot('b', 'b');
    swapSlots();
    expect(getTableSlots()).toEqual({ white: 'b', black: 'a' });
    expect(getTableSlots().white).toBe('b');
    expect(getTableSlots().black).toBe('a');
    expect(getTableBots()?.white.side).toBe('w');
    expect(getTableBots()?.black.side).toBe('b');
  });

  it('clears the slot when its mind is deleted', () => {
    upsertMind(mind('Light', 'a'));
    upsertMind(mind('Night', 'b'));
    setSlot('w', 'a');
    setSlot('b', 'b');
    deleteMind('a');
    expect(getMinds()).toHaveLength(1);
    expect(getTableSlots()).toEqual({ white: null, black: 'b' });
    expect(getTableBots()).toBeNull();
  });

  it('duplicates a mind with a fresh id and record', () => {
    upsertMind(mind('Light', 'a'));
    setSlot('w', 'a');
    recordTableResult('w');
    const copy = duplicateMind('a');
    expect(copy?.id).not.toBe('a');
    expect(copy?.persona.name).toBe('Light copy');
    expect(copy?.record).toEqual({ games: 0, wins: 0, losses: 0, draws: 0 });
    expect(copy?.elo).toBe(1200);
    expect(getMinds()).toHaveLength(2);
  });

  it('adds a game to both table minds and a win to the winner', () => {
    upsertMind(mind('Light', 'a'));
    upsertMind(mind('Night', 'b'));
    setSlot('w', 'a');
    setSlot('b', 'b');
    recordTableResult('b');
    expect(getMind('a')?.record).toEqual({ games: 1, wins: 0, losses: 1, draws: 0 });
    expect(getMind('b')?.record).toEqual({ games: 1, wins: 1, losses: 0, draws: 0 });
    expect(getMind('a')?.elo).toBe(1184);
    expect(getMind('b')?.elo).toBe(1216);
    recordTableResult(null);
    expect(getMind('a')?.record).toEqual({ games: 2, wins: 0, losses: 1, draws: 1 });
    expect(getMind('b')?.record).toEqual({ games: 2, wins: 1, losses: 0, draws: 1 });
    expect(getMind('a')?.elo).toBe(1185);
    expect(getMind('b')?.elo).toBe(1215);
  });

  it('validTable drops ids that are not in the list', () => {
    expect(validTable({ white: 'a', black: 'x' }, [mind('A', 'a')])).toEqual({
      white: 'a',
      black: null,
    });
    expect(difficultyFor('club').preset).toBe('club');
  });

  it('refuses to put the same mind on both table slots', () => {
    upsertMind(mind('Light', 'a'));
    upsertMind(mind('Night', 'b'));
    setSlot('w', 'a');
    expect(setSlot('b', 'a')).toBe(false);
    expect(getTableSlots()).toEqual({ white: 'a', black: null });
    expect(setSlot('b', 'b')).toBe(true);
    expect(setSlot('w', 'b')).toBe(false);
    expect(getTableSlots()).toEqual({ white: 'a', black: 'b' });
    expect(getTableBots()).not.toBeNull();
  });

  it('validTable clears one slot when both hold the same mind', () => {
    expect(validTable({ white: 'a', black: 'a' }, [mind('A', 'a')])).toEqual({
      white: 'a',
      black: null,
    });
    expect(validTable({ white: 'a', black: 'a' }, [])).toEqual({ white: null, black: null });
  });

  it('getTableBots returns null when saved slots hold the same mind', () => {
    upsertMind(mind('Light', 'a'));
    setTableState({ white: 'a', black: 'a' });
    expect(getTableBots()).toBeNull();
  });

  it('skips the rating update for a game where a mind plays itself', () => {
    upsertMind(mind('Light', 'a'));
    const record = recordGameResult({
      whiteId: 'a',
      blackId: 'a',
      winner: 'w',
      result: 'White wins.',
    });
    expect(record?.whiteDelta).toBe(0);
    expect(record?.blackDelta).toBe(0);
    expect(getMind('a')?.elo).toBe(1200);
    expect(getMind('a')?.record).toEqual({ games: 0, wins: 0, losses: 0, draws: 0 });
  });
});
