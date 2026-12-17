import type { Bot } from '../types/bot';
import { validTable, getMinds, getTableSlots, setMindsState, setTableState } from './minds';
import { deletePausedGame, getPausedGames } from './paused';
import { deleteTournament, getTournaments } from './tournaments';
import { removeHistoryForMind } from './history';
import { clearArchive, getArchive } from './lastGame';
import { saveArchivedMinds, saveMinds, saveTable } from './storage';

/**
 * Retired minds. An archived mind is out of the active library, the game picker
 * and tournament setup, but keeps its profile, Elo, record and history.
 * Data lives in its own v3 key (twominds.v3.archived); v2 minds stay where they are.
 */
export const ARCHIVED_LIMIT = 200;

let archived: Bot[] = [];
const listeners = new Set<() => void>();

const notify = (): void => listeners.forEach((listener) => listener());

export function getArchivedMinds(): Bot[] {
  return archived;
}

export function getArchivedMind(id: string | null | undefined): Bot | null {
  if (!id) return null;
  return archived.find((mind) => mind.id === id) ?? null;
}

/** In-memory set, used by hydration. Does not write to storage. */
export function setArchivedState(next: Bot[]): void {
  archived = next.slice(0, ARCHIVED_LIMIT);
}

export function resetArchived(): void {
  archived = [];
  notify();
}

export function subscribeArchived(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Drop unfinished games and tournaments that mention this mind, so nothing is left half-broken. */
function cleanupActive(mindId: string): void {
  for (const game of getPausedGames()) {
    const involved =
      game.whiteId === mindId ||
      game.blackId === mindId ||
      game.state.bots.white.id === mindId ||
      game.state.bots.black.id === mindId;
    if (involved) deletePausedGame(game.id);
  }
  for (const tournament of getTournaments()) {
    if (tournament.status === 'over') continue;
    const involved =
      tournament.players.some((player) => player.id === mindId) ||
      tournament.games.some((game) => game.whiteId === mindId || game.blackId === mindId);
    if (involved) deleteTournament(tournament.id);
  }
}

function clearTableSlot(mindId: string): void {
  const slots = getTableSlots();
  if (slots.white !== mindId && slots.black !== mindId) return;
  const next = validTable(slots);
  setTableState(next);
  void saveTable(next);
}

/** Move a mind from the active library to the archive. Returns the archived mind, or null. */
export function archiveMind(id: string): Bot | null {
  const active = getMinds();
  const mind = active.find((item) => item.id === id);
  if (!mind) return null;
  setMindsState(active.filter((item) => item.id !== id));
  void saveMinds(getMinds());
  clearTableSlot(id);
  cleanupActive(id);
  archived = [mind, ...archived.filter((item) => item.id !== id)].slice(0, ARCHIVED_LIMIT);
  void saveArchivedMinds(archived);
  notify();
  return mind;
}

/** Bring an archived mind back to the active library. Returns the mind, or null. */
export function restoreMind(id: string): Bot | null {
  const mind = archived.find((item) => item.id === id);
  if (!mind) return null;
  archived = archived.filter((item) => item.id !== id);
  void saveArchivedMinds(archived);
  if (!getMinds().some((item) => item.id === id)) {
    setMindsState([{ ...mind, side: 'w' }, ...getMinds()]);
    void saveMinds(getMinds());
  }
  notify();
  return mind;
}

/**
 * Burn a mind for good. Works for an active mind and for an archived mind.
 * Removes the mind record (with its local profile and Elo), its history entries,
 * its table slot, paused games and unfinished tournaments tied to it.
 */
export function burnMind(id: string): boolean {
  const inActive = getMinds().some((item) => item.id === id);
  const inArchive = archived.some((item) => item.id === id);
  if (!inActive && !inArchive) return false;

  if (inActive) {
    setMindsState(getMinds().filter((item) => item.id !== id));
    void saveMinds(getMinds());
    clearTableSlot(id);
  }
  if (inArchive) {
    archived = archived.filter((item) => item.id !== id);
    void saveArchivedMinds(archived);
  }

  cleanupActive(id);
  removeHistoryForMind(id);
  const lastGame = getArchive();
  if (lastGame && (lastGame.bots.white.id === id || lastGame.bots.black.id === id)) {
    clearArchive();
  }
  notify();
  return true;
}
