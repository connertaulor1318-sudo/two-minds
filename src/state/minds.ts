import { HUMAN_ID, type Bot, type MindRecord, type Side } from '../types/bot';
import { blankProfile } from '../types/profile';
import { blankPersona, PERSONA_LIMITS } from '../types/persona';
import { DEFAULT_TEMPERATURE, difficultyFor } from '../logic/difficulty';
import { START_ELO, eloForGame } from '../logic/elo';
import type { GameSummary } from '../types/archive';
import { addHistory } from './history';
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

/**
 * Keep only slot ids that exist in the library.
 * A mind cannot sit on both slots, so a duplicate clears the Black slot.
 */
export function validTable(next: TableSlots, list: Bot[] = minds): TableSlots {
  const ids = new Set(list.map((mind) => mind.id));
  const white = next.white && ids.has(next.white) ? next.white : null;
  const black = next.black && ids.has(next.black) && next.black !== white ? next.black : null;
  return { white, black };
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

export function emptyRecord(): MindRecord {
  return { games: 0, wins: 0, losses: 0, draws: 0 };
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
    modelName: 'Mock (offline)',
    temperature: DEFAULT_TEMPERATURE,
    record: emptyRecord(),
    elo: START_ELO,
    profile: blankProfile(),
  };
  return {
    ...base,
    ...overrides,
    persona,
    avatar: overrides.avatar ?? base.avatar,
    difficulty: overrides.difficulty ?? base.difficulty,
    record: overrides.record ?? base.record,
    profile: overrides.profile ?? base.profile,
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
    modelName: source.modelName,
    temperature: source.temperature,
    baseUrl: source.baseUrl,
    record: emptyRecord(),
    elo: START_ELO,
    profile: { ...(source.profile ?? blankProfile()), updatedAt: Date.now(), updatedBy: 'player' },
  });
  upsertMind(copy);
  return copy;
}

/** Put a mind in one slot. Returns false when that mind is already on the other side. */
export function setSlot(side: Side, mindId: string | null): boolean {
  const valid = mindId && getMind(mindId) ? mindId : null;
  if (valid && (side === 'w' ? table.black === valid : table.white === valid)) return false;
  table = side === 'w' ? { ...table, white: valid } : { ...table, black: valid };
  void saveTable(table);
  return true;
}

export function swapSlots(): void {
  table = { white: table.black, black: table.white };
  void saveTable(table);
}

/**
 * The two minds on the table, as game bots with their slot side.
 * Null until both slots are set with two different minds.
 */
export function getTableBots(): { white: Bot; black: Bot } | null {
  const white = getMind(table.white);
  const black = getMind(table.black);
  if (!white || !black) return null;
  if (white.id === black.id) return null;
  return { white: { ...white, side: 'w' }, black: { ...black, side: 'b' } };
}

function withOutcome(mind: Bot, outcome: 'win' | 'loss' | 'draw', newElo: number): Bot {
  return {
    ...mind,
    elo: newElo,
    record: {
      games: (mind.record?.games ?? 0) + 1,
      wins: (mind.record?.wins ?? 0) + (outcome === 'win' ? 1 : 0),
      losses: (mind.record?.losses ?? 0) + (outcome === 'loss' ? 1 : 0),
      draws: (mind.record?.draws ?? 0) + (outcome === 'draw' ? 1 : 0),
    },
  };
}

export interface GameRecordInput {
  whiteId: string;
  blackId: string;
  winner: Side | null;
  result: string;
  tournamentId?: string | null;
  tournamentName?: string | null;
  /** Names for history, used when one side is the human player. */
  whiteName?: string;
  blackName?: string;
  /** Skip history when a caller records a table result only. */
  addToHistory?: boolean;
}

export interface GameRecordResult {
  whiteBefore: number;
  blackBefore: number;
  whiteAfter: number;
  blackAfter: number;
  whiteDelta: number;
  blackDelta: number;
  summary: GameSummary | null;
}

/**
 * Apply one finished game: Elo and record for both minds, and one history entry.
 * Returns null when one of the minds no longer exists. Nothing is changed then.
 */
export function recordGameResult(input: GameRecordInput): GameRecordResult | null {
  // The human player is not a mind in the library. It plays at the starting Elo.
  const white = input.whiteId === HUMAN_ID ? null : getMind(input.whiteId);
  const black = input.blackId === HUMAN_ID ? null : getMind(input.blackId);
  if ((input.whiteId !== HUMAN_ID && !white) || (input.blackId !== HUMAN_ID && !black)) return null;
  if (!white && !black) return null;
  // A mind cannot play itself. Old saved games like this keep their data and get no rating change.
  const sameMind = input.whiteId === input.blackId && input.whiteId !== HUMAN_ID;
  const sameElo = white?.elo ?? START_ELO;
  const change = sameMind
    ? {
        whiteBefore: sameElo,
        blackBefore: sameElo,
        whiteAfter: sameElo,
        blackAfter: sameElo,
        whiteDelta: 0,
        blackDelta: 0,
      }
    : eloForGame(white?.elo ?? START_ELO, black?.elo ?? START_ELO, input.winner);
  const whiteOutcome = input.winner === 'w' ? 'win' : input.winner === 'b' ? 'loss' : 'draw';
  const blackOutcome = input.winner === 'b' ? 'win' : input.winner === 'w' ? 'loss' : 'draw';
  const whiteNext = white && !sameMind ? withOutcome(white, whiteOutcome, change.whiteAfter) : null;
  const blackNext = black && !sameMind ? withOutcome(black, blackOutcome, change.blackAfter) : null;
  if (whiteNext || blackNext) {
    minds = minds.map((mind) => {
      if (whiteNext && mind.id === white?.id) return whiteNext;
      if (blackNext && mind.id === black?.id) return blackNext;
      return mind;
    });
    void saveMinds(minds);
  }

  let summary: GameSummary | null = null;
  if (input.addToHistory !== false) {
    summary = {
      id: `game-${Date.now().toString(36)}-${Math.floor(Math.random() * 46656).toString(36)}`,
      at: Date.now(),
      whiteId: input.whiteId,
      blackId: input.blackId,
      whiteName: input.whiteName ?? white?.persona.name ?? 'You',
      blackName: input.blackName ?? black?.persona.name ?? 'You',
      winner: input.winner,
      result: input.result,
      whiteEloBefore: change.whiteBefore,
      blackEloBefore: change.blackBefore,
      whiteEloAfter: change.whiteAfter,
      blackEloAfter: change.blackAfter,
      tournamentId: input.tournamentId ?? null,
      tournamentName: input.tournamentName ?? null,
    };
    addHistory(summary);
  }
  return { ...change, summary };
}

/** Add one game to both table minds, with Elo and the record. */
export function recordTableResult(winner: Side | null): GameRecordResult | null {
  if (!table.white || !table.black || table.white === table.black) return null;
  return recordGameResult({
    whiteId: table.white,
    blackId: table.black,
    winner,
    result: '',
    addToHistory: false,
  });
}

/** Forget the library and the table in memory. Used by data reset and tests. */
export function resetMinds(): void {
  minds = [];
  table = { white: null, black: null };
}
