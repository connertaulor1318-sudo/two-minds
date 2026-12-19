import { currentPlayers } from '../logic/human';
import type { GameArchive } from '../types/archive';
import { removeStored, saveLastGame, STORAGE_KEYS } from './storage';

/** The game on the table right now, or the last one that ended. */
let archive: GameArchive | null = null;

export function getArchive(): GameArchive | null {
  return archive ? { ...archive, bots: currentPlayers(archive.bots) } : null;
}

export function setArchive(next: GameArchive | null): void {
  archive = next;
  if (next) void saveLastGame(next);
}

export function clearArchive(): void {
  archive = null;
  void removeStored(STORAGE_KEYS.lastGame);
}
