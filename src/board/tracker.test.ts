import { EMPTY_TRACK, trackPosition, type TrackState } from './tracker';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const AFTER_D5 = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1';
const AFTER_EXD5 = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

function pieceAt(state: TrackState, square: string) {
  return state.pieces.find((piece) => piece.square === square) ?? null;
}

describe('trackPosition', () => {
  it('gives every piece on the start board its own id', () => {
    const { state, exited } = trackPosition(EMPTY_TRACK, START, null);
    expect(state.pieces).toHaveLength(32);
    expect(exited).toEqual([]);
    expect(new Set(state.pieces.map((piece) => piece.id)).size).toBe(32);
    expect(pieceAt(state, 'e2')).toMatchObject({ type: 'p', color: 'w' });
  });

  it('keeps the same id on a moved piece', () => {
    const first = trackPosition(EMPTY_TRACK, START, null).state;
    const pawnBefore = pieceAt(first, 'e2');
    const { state, exited } = trackPosition(first, AFTER_E4, { from: 'e2', to: 'e4' });
    const pawnAfter = pieceAt(state, 'e4');
    expect(pawnAfter?.id).toBe(pawnBefore?.id);
    expect(pieceAt(state, 'e2')).toBeNull();
    expect(exited).toEqual([]);
    expect(state.pieces).toHaveLength(32);
  });

  it('reports a captured piece as exited', () => {
    let state = trackPosition(EMPTY_TRACK, START, null).state;
    state = trackPosition(state, AFTER_E4, { from: 'e2', to: 'e4' }).state;
    state = trackPosition(state, AFTER_D5, { from: 'd7', to: 'd5' }).state;
    const victim = pieceAt(state, 'd5');
    const attacker = pieceAt(state, 'e4');

    const result = trackPosition(state, AFTER_EXD5, { from: 'e4', to: 'd5' });
    expect(pieceAt(result.state, 'd5')?.id).toBe(attacker?.id);
    expect(result.exited.map((piece) => piece.id)).toContain(victim?.id);
    expect(result.state.pieces).toHaveLength(31);
  });

  it('moves the king and the rook together on castling', () => {
    const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const after = 'r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1';
    const before = trackPosition(EMPTY_TRACK, castleFen, null).state;
    const kingId = pieceAt(before, 'e1')?.id;
    const rookId = pieceAt(before, 'h1')?.id;

    const { state } = trackPosition(before, after, { from: 'e1', to: 'g1' });
    expect(pieceAt(state, 'g1')?.id).toBe(kingId);
    expect(pieceAt(state, 'f1')?.id).toBe(rookId);
    expect(pieceAt(state, 'e1')).toBeNull();
    expect(pieceAt(state, 'h1')).toBeNull();
  });

  it('turns a pawn into the promoted piece with the same id', () => {
    const pawnFen = '8/P7/8/8/8/8/8/K6k w - - 0 1';
    const queenFen = 'Q7/8/8/8/8/8/8/K6k b - - 0 1';
    const before = trackPosition(EMPTY_TRACK, pawnFen, null).state;
    const pawnId = pieceAt(before, 'a7')?.id;

    const { state, exited } = trackPosition(before, queenFen, { from: 'a7', to: 'a8' });
    const promoted = pieceAt(state, 'a8');
    expect(promoted?.id).toBe(pawnId);
    expect(promoted?.type).toBe('q');
    expect(exited).toEqual([]);
  });

  it('keeps ids stable when the same position is tracked again', () => {
    const first = trackPosition(EMPTY_TRACK, START, null).state;
    const again = trackPosition(first, START, null).state;
    expect(again.pieces.map((piece) => piece.id)).toEqual(first.pieces.map((piece) => piece.id));
    expect(again.nextId).toBe(first.nextId);
  });

  it('still matches stationary pieces when the last move is unknown', () => {
    const first = trackPosition(EMPTY_TRACK, START, null).state;
    const rookId = pieceAt(first, 'h1')?.id;
    const after = trackPosition(first, AFTER_D5, null).state;
    expect(pieceAt(after, 'h1')?.id).toBe(rookId);
    expect(after.pieces).toHaveLength(32);
  });
});
