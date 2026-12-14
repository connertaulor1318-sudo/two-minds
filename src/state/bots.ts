import { createDefaultBots } from '../presets/bots';
import type { Bot, Side } from '../types/bot';
import { saveBots } from './storage';

/**
 * The bots for the table, kept in memory for this session.
 * Milestone 3 adds the setup screen and milestone 6 adds saving.
 */
export interface BotsState {
  white: Bot;
  black: Bot;
}

let state: BotsState = createDefaultBots();

export function getBotsState(): BotsState {
  return state;
}

export function botForSide(bots: BotsState, side: Side): Bot {
  return side === 'w' ? bots.white : bots.black;
}

export function setBotsState(next: BotsState): void {
  state = next;
}

export function resetBots(): void {
  state = createDefaultBots();
  void saveBots(state);
}

/** Change one bot on one side. Used by the Bot setup screen. */
export function updateBot(side: Side, patch: Partial<Bot>): void {
  const current = side === 'w' ? state.white : state.black;
  const next: Bot = { ...current, ...patch, side };
  state = side === 'w' ? { ...state, white: next } : { ...state, black: next };
  void saveBots(state);
}

/** Exchange the two bots: the White bot becomes Black and the other way round. */
export function swapBotSides(): void {
  state = {
    white: { ...state.black, side: 'w' },
    black: { ...state.white, side: 'b' },
  };
  void saveBots(state);
}

/** Add one game to both records, and one win to the winner. */
export function recordResult(winner: Side | null): void {
  const bump = (bot: Bot): Bot => ({
    ...bot,
    record: {
      games: bot.record.games + 1,
      wins: bot.record.wins + (winner && bot.side === winner ? 1 : 0),
    },
  });
  state = { white: bump(state.white), black: bump(state.black) };
  void saveBots(state);
}
