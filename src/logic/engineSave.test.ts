import { Chess } from 'chess.js';
import { GameEngine } from './engine';
import { createRng } from './random';
import { MockClient } from '../mock/mockClient';
import { makeBot } from '../testing/fixtures';
import { difficultyFor } from './difficulty';
import type { EngineState } from '../types/game';

function engineWith(rngSeed = 5): GameEngine {
  const bots = {
    white: makeBot({ id: 'white-mind', side: 'w', persona: { ...makeBot().persona, name: 'First Light' } }),
    black: makeBot({
      id: 'black-mind',
      side: 'b',
      persona: { ...makeBot().persona, name: 'Night Shift' },
      difficulty: difficultyFor('casual'),
    }),
  };
  return new GameEngine(bots, { rng: createRng(rngSeed) });
}

describe('pause and resume: full game state', () => {
  it('restores the exact board, side to move, moves, moods and talk', async () => {
    const engine = engineWith();
    const white = new MockClient(createRng(11));
    const black = new MockClient(createRng(22));

    await engine.playOpening(white);
    await engine.playOpening(black);
    for (let i = 0; i < 6; i += 1) {
      await engine.playTurn(i % 2 === 0 ? white : black);
    }
    const before = engine.snapshot();
    const state = JSON.parse(JSON.stringify(engine.exportState())) as EngineState;
    const restored = GameEngine.fromState(state, { rng: createRng(33) });
    const after = restored.snapshot();

    expect(after.fen).toBe(before.fen);
    expect(after.turn).toBe(before.turn);
    expect(after.moves).toEqual(before.moves);
    expect(after.moods).toEqual(before.moods);
    expect(after.conversation).toEqual(before.conversation);
    expect(after.callCount).toBe(before.callCount);
    expect(after.legal.map((move) => move.uci)).toEqual(before.legal.map((move) => move.uci));
    expect(restored.exportState().fen).toBe(state.fen);
  });

  it('keeps castling rights and the en passant square through a save', () => {
    const engine = engineWith();
    const state0 = engine.exportState();
    expect(state0.fen).toContain('KQkq');

    // e4 a6 e5 d5 gives White a legal en passant capture on d6.
    for (const uci of ['e2e4', 'a7a6', 'e4e5', 'd7d5']) {
      expect(engine.playManualMove(uci).error).toBeUndefined();
    }
    const enPassant = engine.snapshot().fen;
    expect(enPassant.split(' ')[3]).toBe('d6');
    const restoredEp = GameEngine.fromState(JSON.parse(JSON.stringify(engine.exportState())) as EngineState);
    expect(restoredEp.snapshot().fen).toBe(enPassant);
    // The en passant capture is still legal after the restore.
    expect(restoredEp.snapshot().legal.map((move) => move.uci)).toContain('e5d6');

    // Castling: e4 e5 Nf3 Nc6 Bc4 Nf6 O-O.
    const castling = engineWith();
    for (const uci of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1']) {
      const result = castling.playManualMove(uci);
      expect(result.error).toBeUndefined();
    }
    const castled = castling.snapshot().fen;
    expect(castled).toContain('RNBQ1RK1');
    // White lost both castling rights, Black still has them.
    expect(castled.split(' ')[2]).toBe('kq');
    const restored = GameEngine.fromState(
      JSON.parse(JSON.stringify(castling.exportState())) as EngineState,
    );
    expect(restored.snapshot().fen).toBe(castled);
    const check = new Chess(castled);
    expect(check.fen()).toBe(castled);
    expect(check.turn()).toBe('b');
  });

  it('restores a finished game with its result and winner', () => {
    const engine = engineWith();
    engine.resign('w');
    const state = JSON.parse(JSON.stringify(engine.exportState())) as EngineState;
    const restored = GameEngine.fromState(state);
    expect(restored.isOver).toBe(true);
    expect(restored.snapshot().winner).toBe('b');
    expect(restored.snapshot().result).toContain('resigns');
  });
});

describe('a model reply that arrives after the game ended', () => {
  it('does not put a move on the board when the game is resigned while the model thinks', async () => {
    const engine = engineWith();
    const client = {
      id: 'slow',
      complete: async () => {
        engine.resign('w');
        return JSON.stringify({ move: 'e2e4', say: 'Too late.', mood: 'calm', reason: 'late' });
      },
    };
    const result = await engine.playTurn(client);
    expect(result.done).toBe(true);
    expect(result.record).toBeNull();
    expect(engine.snapshot().moves).toHaveLength(0);
    expect(engine.snapshot().fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(engine.snapshot().winner).toBe('b');
    expect(engine.snapshot().result).toContain('resigns');
  });

  it('does not retry or move after a resignation during the first failed call', async () => {
    const engine = engineWith();
    let calls = 0;
    const client = {
      id: 'slow',
      complete: async () => {
        calls += 1;
        engine.resign('w');
        throw new Error('offline');
      },
    };
    const result = await engine.playTurn(client);
    expect(calls).toBe(1);
    expect(result.record).toBeNull();
    expect(engine.snapshot().moves).toHaveLength(0);
    expect(engine.isOver).toBe(true);
  });
});

describe('opening and closing conversation', () => {
  it('runs a two-line opening, with the second line answering the first', async () => {
    const engine = engineWith();
    const white = new MockClient(createRng(3));
    const black = new MockClient(createRng(4));
    expect(engine.nextOpeningSide()).toBe('w');
    const first = await engine.playOpening(white);
    expect(first.line?.side).toBe('w');
    expect(first.calls).toBe(1);
    expect(engine.nextOpeningSide()).toBe('b');
    const second = await engine.playOpening(black);
    expect(second.line?.side).toBe('b');
    expect(second.line?.replyTo).toBe(first.line?.id);
    expect(engine.nextOpeningSide()).toBeNull();
    expect(engine.snapshot().openingDone).toBe(true);
    expect(engine.snapshot().callCount).toBe(2);
    expect(engine.snapshot().conversation).toHaveLength(2);
  });

  it('makes each move line answer the opponent line', async () => {
    const engine = engineWith();
    const white = new MockClient(createRng(7));
    const black = new MockClient(createRng(8));
    await engine.playOpening(white);
    await engine.playOpening(black);
    await engine.playTurn(white);
    await engine.playTurn(black);
    const lines = engine.snapshot().conversation;
    const openingLast = lines[1];
    const whiteMove = lines[2];
    const blackMove = lines[3];
    expect(whiteMove?.phase).toBe('move');
    expect(whiteMove?.replyTo).toBe(openingLast?.id);
    expect(blackMove?.phase).toBe('move');
    expect(blackMove?.replyTo).toBe(whiteMove?.id);
  });

  it('lets the loser speak first and the winner answer after the game', async () => {
    const engine = engineWith();
    const white = new MockClient(createRng(5));
    const black = new MockClient(createRng(6));
    engine.resign('w');
    expect(engine.nextClosingSide()).toBe('w');
    const first = await engine.playClosing(white);
    expect(first.line?.side).toBe('w');
    const second = await engine.playClosing(black);
    expect(second.line?.side).toBe('b');
    expect(second.line?.replyTo).toBe(first.line?.id);
    expect(engine.nextClosingSide()).toBeNull();
    expect(engine.snapshot().closingDone).toBe(true);
    expect(engine.snapshot().conversation.filter((line) => line.phase === 'closing')).toHaveLength(2);
  });

  it('skips opening and closing when talk is set to moves only', async () => {
    const bots = { white: makeBot({ id: 'w', side: 'w' }), black: makeBot({ id: 'b', side: 'b' }) };
    const engine = new GameEngine(bots, { fullTalk: false });
    expect(engine.nextOpeningSide()).toBeNull();
    expect(engine.snapshot().openingDone).toBe(true);
    engine.resign('w');
    expect(engine.nextClosingSide()).toBeNull();
    expect(engine.snapshot().closingDone).toBe(true);
  });

  it('uses a local fallback line when a talk call fails', async () => {
    const engine = engineWith();
    const broken = {
      id: 'broken',
      complete: async () => {
        throw new Error('offline');
      },
      talk: async () => {
        throw new Error('offline');
      },
    };
    const result = await engine.playOpening(broken);
    expect(result.line?.text.length).toBeGreaterThan(5);
    expect(result.error).toContain('offline');
    expect(engine.nextOpeningSide()).toBe('b');
  });

  it('ends the game when the Mock minds play with full conversation', async () => {
    const engine = engineWith(17);
    const white = new MockClient(createRng(101));
    const black = new MockClient(createRng(202));
    await engine.playOpening(white);
    await engine.playOpening(black);
    let guard = 0;
    while (!engine.isOver && guard < 700) {
      const turn = engine.snapshot().turn;
      await engine.playTurn(turn === 'w' ? white : black);
      guard += 1;
    }
    while (engine.nextClosingSide()) {
      const side = engine.nextClosingSide();
      await engine.playClosing(side === 'w' ? white : black);
    }
    const snapshot = engine.snapshot();
    expect(snapshot.status).toBe('over');
    expect(snapshot.openingDone).toBe(true);
    expect(snapshot.closingDone).toBe(true);
    const phases = snapshot.conversation.map((line) => line.phase);
    expect(phases.slice(0, 2)).toEqual(['opening', 'opening']);
    expect(phases.slice(-2)).toEqual(['closing', 'closing']);
    // Every mind spoke at the opening and the closing.
    expect(new Set(snapshot.conversation.map((line) => line.side)).size).toBe(2);
  });
});
