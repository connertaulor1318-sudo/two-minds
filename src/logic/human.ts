import { HUMAN_ID, type Bot, type Side } from '../types/bot';
import { blankPersona } from '../types/persona';
import { getPlayer } from '../state/player';
import { difficultyFor } from './difficulty';
import { START_ELO } from './elo';

/** The name the app shows for the human player in chat, logs and the archive. */
export const HUMAN_NAME = 'You';

/**
 * A plain player record for the human side. It is not a mind and is never
 * saved in the library. Games where the human plays use this for the log,
 * the archive and the result card.
 */
export function makeHumanBot(side: Side): Bot {
  const player = getPlayer();
  return {
    id: HUMAN_ID,
    side,
    persona: { ...blankPersona(), name: player.name, tagline: 'Human player' },
    avatar: player.avatar,
    difficulty: difficultyFor('casual'),
    provider: 'mock',
    model: 'mock-1',
    modelName: 'Mock (offline)',
    temperature: 0,
    record: { games: 0, wins: 0, losses: 0, draws: 0 },
    elo: START_ELO,
    profile: player.profile,
  };
}

/** A paused game or log may predate a player edit. Never rewrite the saved game. */
export function currentPlayers(bots: { white: Bot; black: Bot }) {
  return {
    white: bots.white.id === HUMAN_ID ? makeHumanBot('w') : bots.white,
    black: bots.black.id === HUMAN_ID ? makeHumanBot('b') : bots.black,
  };
}
