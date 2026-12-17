import {
  advanceKnockout,
  createTournament,
  estimateMinimumCalls,
  pendingGame,
  recordTournamentGame,
  roundRobinPairs,
  seedOrder,
  standings,
} from './tournament';
import type { Tournament, TournamentPlayer } from '../types/tournament';

const players = (count: number, startElo = 1200): TournamentPlayer[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `m${index + 1}`,
    name: `Mind ${index + 1}`,
    elo: startElo + (count - index) * 10,
  }));

function finishAll(tournament: Tournament, pick: (index: number) => 'w' | 'b' | null): Tournament {
  let current = tournament;
  let guard = 0;
  while (current.status !== 'over' && guard < 100) {
    const game = pendingGame(current);
    if (!game) break;
    current = recordTournamentGame(current, game.id, {
      winner: pick(guard),
      result: 'Test result.',
      calls: 5,
    });
    guard += 1;
  }
  return current;
}

describe('tournament setup', () => {
  it('needs 3 to 8 different minds', () => {
    expect(createTournament({ name: 'Cup', format: 'roundRobin', players: players(2) })).toBeNull();
    const dup = [players(3)[0], players(3)[0], players(3)[1]];
    expect(createTournament({ name: 'Cup', format: 'roundRobin', players: dup })).toBeNull();
    expect(createTournament({ name: 'Cup', format: 'roundRobin', players: players(9) })?.players).toHaveLength(8);
    expect(createTournament({ name: 'Cup', format: 'roundRobin', players: players(3) })).not.toBeNull();
  });

  it('makes every pair play once in a round robin', () => {
    const pairs = roundRobinPairs(4);
    expect(pairs).toHaveLength(6);
    const keys = pairs.map((pair) => [pair.whiteIndex, pair.blackIndex].sort().join('-'));
    expect(new Set(keys).size).toBe(6);
    const whites = [0, 1, 2, 3].map(
      (index) => pairs.filter((pair) => pair.whiteIndex === index).length,
    );
    expect(Math.max(...whites) - Math.min(...whites)).toBeLessThanOrEqual(1);
  });

  it('builds a 4-mind round robin with 6 games', () => {
    const tournament = createTournament({ name: 'Round Robin', format: 'roundRobin', players: players(4) });
    expect(tournament?.games).toHaveLength(6);
    expect(tournament?.games.every((game) => game.status === 'pending')).toBe(true);
    expect(estimateMinimumCalls(tournament!)).toBe(24);
  });

  it('uses the standard seed order for a knockout bracket', () => {
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it('builds a 4-mind knockout with two semis and then a final', () => {
    const tournament = createTournament({ name: 'Cup', format: 'knockout', players: players(4) })!;
    expect(tournament.games).toHaveLength(2);
    expect(tournament.bracket).toHaveLength(1);
    expect(pendingGame(tournament)).not.toBeNull();

    const first = recordTournamentGame(tournament, tournament.games[0].id, {
      winner: 'w',
      result: 'White wins.',
      calls: 6,
    });
    expect(first.status).toBe('running');
    expect(first.games).toHaveLength(2);
    const second = recordTournamentGame(first, first.games[1].id, {
      winner: 'w',
      result: 'White wins.',
      calls: 6,
    });
    expect(second.bracket).toHaveLength(2);
    expect(second.games).toHaveLength(3);
    expect(second.championId).toBeNull();
    const finalGame = pendingGame(second)!;
    const final = recordTournamentGame(second, finalGame.id, {
      winner: 'b',
      result: 'Black wins.',
      calls: 7,
    });
    expect(final.status).toBe('over');
    expect(final.championId).toBe(finalGame.blackId);
  });

  it('gives byes to the top seeds in a 5-mind knockout', () => {
    const tournament = createTournament({ name: 'Cup 5', format: 'knockout', players: players(5) })!;
    const round1 = tournament.bracket[0];
    const byes = round1.entries.filter((entry) => entry.kind === 'bye');
    const games = round1.entries.filter((entry) => entry.kind === 'game');
    expect(byes).toHaveLength(3);
    expect(games).toHaveLength(1);
    // The top three seeds get the byes.
    const byeIds = byes.map((entry) => (entry.kind === 'bye' ? entry.mindId : ''));
    expect(byeIds).toContain('m1');
    expect(byeIds).toContain('m2');
    expect(byeIds).toContain('m3');

    const done = finishAll(tournament, () => 'w');
    expect(done.status).toBe('over');
    expect(done.games).toHaveLength(4);
    expect(done.championId).toBe('m1');
  });

  it('never schedules a third-place game', () => {
    const tournament = createTournament({ name: 'Cup', format: 'knockout', players: players(4) })!;
    const done = finishAll(tournament, (index) => (index % 2 === 0 ? 'w' : 'b'));
    expect(done.games).toHaveLength(3);
  });
});

describe('round robin results and standings', () => {
  it('crowns the leader when every game is done', () => {
    const tournament = createTournament({ name: 'League', format: 'roundRobin', players: players(4) })!;
    // Mind 1 wins every game it plays in.
    let current: Tournament = tournament;
    let guard = 0;
    while (current.status !== 'over' && guard < 20) {
      const game = pendingGame(current);
      if (!game) break;
      const winner = game.whiteId === 'm1' ? 'w' : game.blackId === 'm1' ? 'b' : 'w';
      current = recordTournamentGame(current, game.id, { winner, result: 'Done.', calls: 4 });
      guard += 1;
    }
    expect(current.status).toBe('over');
    expect(current.games).toHaveLength(6);
    const table = standings(current);
    expect(table[0].mindId).toBe('m1');
    expect(table[0].points).toBe(3);
    expect(table[0].wins).toBe(3);
    expect(current.championId).toBe('m1');
  });

  it('counts a draw as half a point for both sides', () => {
    const tournament = createTournament({ name: 'League', format: 'roundRobin', players: players(3) })!;
    const game = tournament.games[0];
    const updated = recordTournamentGame(tournament, game.id, {
      winner: null,
      result: 'Draw.',
      calls: 3,
    });
    const table = standings(updated);
    const white = table.find((row) => row.mindId === game.whiteId)!;
    const black = table.find((row) => row.mindId === game.blackId)!;
    expect(white.draws).toBe(1);
    expect(white.points).toBe(0.5);
    expect(black.points).toBe(0.5);
  });

  it('records the Elo change and calls on the game', () => {
    const tournament = createTournament({ name: 'League', format: 'roundRobin', players: players(3) })!;
    const game = tournament.games[0];
    const updated = recordTournamentGame(tournament, game.id, {
      winner: 'w',
      result: 'White wins.',
      calls: 9,
      elo: { whiteBefore: 1200, blackBefore: 1200, whiteAfter: 1216, blackAfter: 1184 },
    });
    const done = updated.games.find((item) => item.id === game.id)!;
    expect(done.status).toBe('over');
    expect(done.calls).toBe(9);
    expect(done.elo?.whiteAfter).toBe(1216);
    expect(updated.currentGameId).toBeNull();
  });

  it('advanceKnockout does not change a bracket with unfinished games', () => {
    const tournament = createTournament({ name: 'Cup', format: 'knockout', players: players(4) })!;
    const result = advanceKnockout(tournament);
    expect(result.games).toHaveLength(2);
    expect(result.championId).toBeNull();
  });
});
