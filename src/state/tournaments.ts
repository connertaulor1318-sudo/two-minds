import type { Tournament } from '../types/tournament';
import { deletePausedGame, getPausedGames } from './paused';
import { saveTournaments } from './storage';

let tournaments: Tournament[] = [];
const listeners = new Set<() => void>();

const notify = (): void => listeners.forEach((listener) => listener());

export function getTournaments(): Tournament[] {
  return tournaments;
}

export function getTournament(id: string | null | undefined): Tournament | null {
  if (!id) return null;
  return tournaments.find((item) => item.id === id) ?? null;
}

/** In-memory set, used by hydration. */
export function setTournamentsState(next: Tournament[]): void {
  tournaments = next;
}

export function upsertTournament(tournament: Tournament): void {
  const exists = tournaments.some((item) => item.id === tournament.id);
  tournaments = exists
    ? tournaments.map((item) => (item.id === tournament.id ? tournament : item))
    : [tournament, ...tournaments];
  void saveTournaments(tournaments);
  notify();
}

/** Delete a tournament and any saved game that belongs to it. */
export function deleteTournament(id: string): void {
  const next = tournaments.filter((item) => item.id !== id);
  if (next.length === tournaments.length) return;
  tournaments = next;
  for (const game of getPausedGames()) {
    if (game.tournamentId === id) deletePausedGame(game.id);
  }
  void saveTournaments(tournaments);
  notify();
}

export function resetTournaments(): void {
  tournaments = [];
  notify();
}

export function subscribeTournaments(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
