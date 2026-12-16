import type { Bot, Side } from '../types/bot';
import { blankPersona, PERSONA_LIMITS } from '../types/persona';
import { difficultyFor } from '../logic/difficulty';
import { saveMinds, saveTable } from './storage';

/**
 * The library of player-made minds and the two slots on the table.
 * There are no default minds: a fresh install starts with an empty library.
 */
export interface TableSlots {
  white: string | null;
  black: string | null;
}

let minds: Bot[] = [];
let table: TableSlots = { white: null, black: null };

export function getMinds(): Bot[] {
  return minds;
}

export function getMind(id: string | null | undefined): Bot | null {
  if (!id) return null;
  return minds.find((mind) => mind.id === id) ?? null;
}

export function getTableSlots(): TableSlots {
  return table;
}

/** In-memory set, used by hydration. Does not write to storage. */
export function setMindsState(next: Bot[]): void {
  minds = next;
}

/** In-memory set, used by hydration. Does not write to storage. */
export function setTableState(next: TableSlots): void {
  table = next;
}

/** Keep only slot ids that exist in the library. */
export function validTable(next: TableSlots, list: Bot[] = minds): TableSlots {
  const ids = new Set(list.map((mind) => mind.id));
  return {
    white: next.white && ids.has(next.white) ? next.white : null,
    black: next.black && ids.has(next.black) ? next.black : null,
  };
}

export function newMindId(name: string): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'mind';
  const stamp = Date.now().toString(36);
  const salt = Math.floor(Math.random() * 46656)
    .toString(36)
    .padStart(3, '0');
  return `mind-${slug}-${stamp}${salt}`;
}

/** A fresh mind with neutral settings. Names and styles come from the player. */
export function createMind(overrides: Partial<Bot> = {}): Bot {
  const persona = { ...blankPersona(), ...(overrides.persona ?? {}) };
  const base: Bot = {
    id: newMindId(persona.name),
    side: 'w',
    persona,
    avatar: { kind: 'monogram', color: 'blue' },
    difficulty: difficultyFor('club'),
    provider: 'mock',
    model: 'mock-1',
    temperature: 0.7,
    record: { games: 0, wins: 0 },
  };
  return {
    ...base,
    ...overrides,
    persona,
    avatar: overrides.avatar ?? base.avatar,
    difficulty: overrides.difficulty ?? base.difficulty,
    record: overrides.record ?? base.record,
  };
}

/** Add a new mind, or replace one with the same id. */
export function upsertMind(bot: Bot): void {
  const index = minds.findIndex((mind) => mind.id === bot.id);
  if (index >= 0) {
    minds = minds.map((mind) => (mind.id === bot.id ? bot : mind));
  } else {
    minds = [bot, ...minds];
  }
  void saveMinds(minds);
}

export function updateMind(id: string, patch: Partial<Bot>): void {
  const current = getMind(id);
  if (!current) return;
  upsertMind({ ...current, ...patch, id: current.id });
}

export function deleteMind(id: string): void {
  minds = minds.filter((mind) => mind.id !== id);
  table = validTable({
    white: table.white === id ? null : table.white,
    black: table.black === id ? null : table.black,
  });
  void saveMinds(minds);
  void saveTable(table);
}

export function duplicateMind(id: string): Bot | null {
  const source = getMind(id);
  if (!source) return null;
  const suffix = ' copy';
  const name = `${source.persona.name.slice(0, PERSONA_LIMITS.name - suffix.length)}${suffix}`;
  const copy = createMind({
    id: newMindId(name),
    persona: { ...source.persona, name, catchphrases: [...source.persona.catchphrases], never: [...source.persona.never] },
    avatar: { ...source.avatar },
    difficulty: { ...source.difficulty },
    provider: source.provider,
    model: source.model,
    temperature: source.temperature,
    baseUrl: source.baseUrl,
    record: { games: 0, wins: 0 },
  });
  upsertMind(copy);
  return copy;
}

export function setSlot(side: Side, mindId: string | null): void {
  const valid = mindId && getMind(mindId) ? mindId : null;
  table = side === 'w' ? { ...table, white: valid } : { ...table, black: valid };
  void saveTable(table);
}

export function swapSlots(): void {
  table = { white: table.black, black: table.white };
  void saveTable(table);
}

/** The two minds on the table, as game bots with their slot side. Null until both slots are set. */
export function getTableBots(): { white: Bot; black: Bot } | null {
  const white = getMind(table.white);
  const black = getMind(table.black);
  if (!white || !black) return null;
  return { white: { ...white, side: 'w' }, black: { ...black, side: 'b' } };
}

/** Add one game to both table minds, and one win to the winner. */
export function recordTableResult(winner: Side | null): void {
  const bump = (id: string | null, side: Side): Bot | null => {
    const mind = getMind(id);
    if (!mind) return null;
    return {
      ...mind,
      record: {
        games: mind.record.games + 1,
        wins: mind.record.wins + (winner && winner === side ? 1 : 0),
      },
    };
  };
  const white = bump(table.white, 'w');
  const black = bump(table.black, 'b');
  let changed = false;
  minds = minds.map((mind) => {
    if (white && mind.id === white.id) {
      changed = true;
      return white;
    }
    if (black && mind.id === black.id) {
      changed = true;
      return black;
    }
    return mind;
  });
  if (changed) void saveMinds(minds);
}

/** Forget the library and the table in memory. Used by data reset and tests. */
export function resetMinds(): void {
  minds = [];
  table = { white: null, black: null };
}
