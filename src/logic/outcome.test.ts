import { makeHumanBot } from './human';
import { outcome } from './outcome';
import type { Bot } from '../types/bot';

const white: Bot = { ...makeHumanBot('w'), id: 'sky', avatar: { kind: 'photo', uri: 'sky.jpg' } };
const black: Bot = { ...makeHumanBot('b'), avatar: { kind: 'photo', uri: 'player.jpg' } };
const game = { bots: { white, black }, winner: null, resigned: null, result: null };

it('celebrates a black player win with the player photo', () => {
  const end = outcome({ ...game, winner: 'b' });
  expect([end.variant, end.title, end.portraits[0].avatar]).toEqual(['win', 'You win', black.avatar]);
});

it('shows the winning persona when the player resigns', () => {
  expect(outcome({ ...game, resigned: 'b' })).toMatchObject({ variant: 'loss', portraits: [white] });
});

it('splits a draw and does not call a stopped game a draw', () => {
  expect(outcome(game)).toMatchObject({ variant: 'draw', portraits: [white, black] });
  expect(outcome({ ...game, result: 'Game stopped: no legal move could be found.' }).variant).toBe('stopped');
});

it('celebrates a persona victory without assuming a human side', () => {
  const rival = { ...black, id: 'rival' };
  expect(outcome({ ...game, bots: { white, black: rival }, winner: 'b' }))
    .toMatchObject({ variant: 'win', portraits: [rival] });
});
