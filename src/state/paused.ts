import type { EngineState } from '../types/game';
import type { OngoingGame } from '../types/tournament';
import { savePaused } from './storage';

/** One saved, unfinished game. The full engine state is inside. */
export interface PausedGame extends OngoingGame {
  state: EngineState;
}

export const PAUSED_LIMIT = 30;

let paused: PausedGame[] = [];
const listeners = new Set<() => void>();

const notify = (): void => listeners.forEach((listener) => listener());

export function getPausedGames(): PausedGame[] {
  return paused;
}

export function getPausedGame(id: string | null | undefined): PausedGame | null {
  if (!id) return null;
  return paused.find((game) => game.id === id) ?? null;
}

/** In-memory set, used by hydration. */
export function setPausedState(next: PausedGame[]): void {
  paused = next.slice(0, PAUSED_LIMIT);
}

/** Add or replace one saved game. The newest 30 are kept. */
export function savePausedGame(game: PausedGame): void {
  const next = [game, ...paused.filter((item) => item.id !== game.id)]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, PAUSED_LIMIT);
  paused = next;
  void savePaused(paused);
  notify();
}

export function deletePausedGame(id: string): void {
  const next = paused.filter((game) => game.id !== id);
  if (next.length === paused.length) return;
  paused = next;
  void savePaused(paused);
  notify();
}

export function resetPaused(): void {
  paused = [];
  notify();
}

export function subscribePaused(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
