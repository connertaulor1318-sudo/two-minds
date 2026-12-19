import type { GameSummary } from '../types/archive';
import { HUMAN_ID } from '../types/bot';
import { blankProfile } from '../types/profile';
import { getHistory, resetHistoryForTests, rivalriesFor, setHistoryState } from './history';
import { savePlayer } from './player';

function game(overrides: Partial<GameSummary>): GameSummary {
  return {
    id: 'g1',
    at: 1,
    whiteId: 'a',
    blackId: 'b',
    whiteName: 'Alpha',
    blackName: 'Beta',
    winner: 'w',
    result: 'White wins.',
    whiteEloBefore: 1200,
    blackEloBefore: 1200,
    whiteEloAfter: 1216,
    blackEloAfter: 1184,
    ...overrides,
  };
}

beforeEach(async () => {
  resetHistoryForTests();
  await savePlayer({
    name: 'You',
    avatar: { kind: 'monogram', color: 'blue' },
    profile: blankProfile(),
  });
});


describe('human player names in history', () => {
  it('uses the current player name for one human side', async () => {
    setHistoryState([game({ whiteId: HUMAN_ID, whiteName: 'Old name' })]);
    await savePlayer({
      name: 'Lunar',
      avatar: { kind: 'monogram', color: 'blue' },
      profile: blankProfile(),
    });
    expect(getHistory()[0].whiteName).toBe('Lunar');
    expect(getHistory()[0].blackName).toBe('Beta');
  });

  it('uses the current player name for both sides when both are human', async () => {
    setHistoryState([
      game({ whiteId: HUMAN_ID, blackId: HUMAN_ID, whiteName: 'Old', blackName: 'Older' }),
    ]);
    await savePlayer({
      name: 'Lunar',
      avatar: { kind: 'monogram', color: 'blue' },
      profile: blankProfile(),
    });
    expect(getHistory()[0].whiteName).toBe('Lunar');
    expect(getHistory()[0].blackName).toBe('Lunar');
  });
});

describe('rivalries', () => {
  it('shows the current player name for a human rival', async () => {
    setHistoryState([
      game({ id: 'g1', at: 1, whiteId: 'a', blackId: HUMAN_ID, blackName: 'Old name' }),
    ]);
    await savePlayer({
      name: 'Lunar',
      avatar: { kind: 'monogram', color: 'blue' },
      profile: blankProfile(),
    });
    const rivalries = rivalriesFor('a');
    expect(rivalries).toHaveLength(1);
    expect(rivalries[0].opponentName).toBe('Lunar');
    expect(rivalries[0].wins).toBe(1);
  });
});
