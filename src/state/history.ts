import type { GameSummary } from '../types/archive';
import { HUMAN_ID } from '../types/bot';
import { getPlayer } from './player';
import { saveHistory } from './storage';

export const HISTORY_LIMIT = 100;

let history: GameSummary[] = [];
const listeners = new Set<() => void>();

const notify = (): void => listeners.forEach((listener) => listener());

export function getHistory(): GameSummary[] {
  return history.map((game) => {
    const white = game.whiteId === HUMAN_ID;
    const black = game.blackId === HUMAN_ID;
    if (!white && !black) return game;
    const name = getPlayer().name;
    return {
      ...game,
      ...(white ? { whiteName: name } : {}),
      ...(black ? { blackName: name } : {}),
    };
  });
}

export function setHistoryState(next: GameSummary[]): void {
  history = next.slice(0, HISTORY_LIMIT);
}

/** Tests call this to start with an empty history. */
export function resetHistoryForTests(): void {
  history = [];
  notify();
}

/** Add one finished game. Keeps the newest 100. */
export function addHistory(summary: GameSummary): void {
  history = [summary, ...history].slice(0, HISTORY_LIMIT);
  void saveHistory(history);
  notify();
}

export function clearHistory(): void {
  history = [];
  void saveHistory(history);
  notify();
}

/** Remove every finished game where this mind played. Used when a mind is burned. */
export function removeHistoryForMind(mindId: string): void {
  const next = history.filter((game) => game.whiteId !== mindId && game.blackId !== mindId);
  if (next.length === history.length) return;
  history = next;
  void saveHistory(history);
  notify();
}

export function subscribeHistory(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** All finished games where this mind played, newest first. */
export function historyForMind(mindId: string): GameSummary[] {
  return getHistory().filter((game) => game.whiteId === mindId || game.blackId === mindId);
}

export interface Rivalry {
  opponentId: string;
  opponentName: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  lastResult: 'win' | 'draw' | 'loss';
  lastAt: number;
}

/** Rivalries for one mind, built from the local history. Biggest first. */
export function rivalriesFor(mindId: string, limit = 5): Rivalry[] {
  const map = new Map<string, Rivalry>();
  for (const game of getHistory().filter((item) => item.whiteId === mindId || item.blackId === mindId)) {
    const isWhite = game.whiteId === mindId;
    const opponentId = isWhite ? game.blackId : game.whiteId;
    const opponentName = isWhite ? game.blackName : game.whiteName;
    const own: 'w' | 'b' = isWhite ? 'w' : 'b';
    const outcome: 'win' | 'draw' | 'loss' =
      game.winner === null ? 'draw' : game.winner === own ? 'win' : 'loss';
    const current = map.get(opponentId) ?? {
      opponentId,
      opponentName,
      games: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      lastResult: outcome,
      lastAt: game.at,
    };
    current.games += 1;
    if (outcome === 'win') current.wins += 1;
    else if (outcome === 'draw') current.draws += 1;
    else current.losses += 1;
    current.opponentName = opponentName;
    if (game.at >= current.lastAt) {
      current.lastAt = game.at;
      current.lastResult = outcome;
    }
    map.set(opponentId, current);
  }
  return [...map.values()]
    .sort((a, b) => b.games - a.games || b.lastAt - a.lastAt)
    .slice(0, limit);
}
