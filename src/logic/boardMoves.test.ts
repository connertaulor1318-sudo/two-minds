import { legalBoardMoves } from './boardMoves';
import { START_FEN } from '../testing/fixtures';

describe('legalBoardMoves', () => {
  it('lists the 20 legal moves from the start', () => {
    const moves = legalBoardMoves(START_FEN);
    expect(moves).toHaveLength(20);
    expect(moves.map((move) => `${move.from}${move.to}`)).toContain('e2e4');
    const e4 = moves.find((move) => move.from === 'e2' && move.to === 'e4');
    expect(e4).toEqual({ from: 'e2', to: 'e4', promotion: false, capture: false });
  });

  it('marks captures and promotions', () => {
    const capture = legalBoardMoves('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
    const take = capture.find((move) => move.from === 'e4' && move.to === 'd5');
    expect(take?.capture).toBe(true);

    const promo = legalBoardMoves('8/P7/8/8/8/8/8/K6k w - - 0 1');
    const promote = promo.find((move) => move.from === 'a7' && move.to === 'a8');
    expect(promote?.promotion).toBe(true);
  });

  it('never throws on a broken position', () => {
    expect(legalBoardMoves('not a fen')).toEqual([]);
  });
});
