import { currentPlayers } from '../logic/human';
import type { GameArchive } from '../types/archive';
import { removeStored, saveLastGame, STORAGE_KEYS } from './storage';

/** The game on the table right now, or the last one that ended. */
let archive: GameArchive | null = null;

// Closing words and ratings arrive after the clock has stopped.
let finish: { game: GameArchive; ended: number } | null = null;
const listeners = new Set<() => void>();
export const getFinish = () => finish;
export function subscribeFinish(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function getArchive(): GameArchive | null {
  return archive ? { ...archive, bots: currentPlayers(archive.bots) } : null;
}

export function setArchive(next: GameArchive | null): void {
  if (next?.status === 'over') {
    const same = finish?.game.startedAt === next.startedAt;
    finish = { game: { ...next, bots: currentPlayers(next.bots) }, ended: same && finish ? finish.ended : next.savedAt };
  } else finish = null;
  archive = next;
  listeners.forEach(notify => notify());
  if (next) void saveLastGame(next);
}

export function clearArchive(): void {
  setArchive(null);
  void removeStored(STORAGE_KEYS.lastGame);
}
