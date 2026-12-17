import { Chess } from 'chess.js';
import { GameEngine } from './engine';
import { createRng } from './random';
import { MockClient } from '../mock/mockClient';
import { makeBot } from '../testing/fixtures';
import { difficultyFor } from './difficulty';
import { ProviderError } from '../providers/errors';
import type { Bot } from '../types/bot';
import type { ChatMessage, MoveClient, MoveRequest } from '../types/game';

function engineWith(options: {
  rng?: () => number;
  white?: Partial<Bot>;
  black?: Partial<Bot>;
} = {}): GameEngine {
  const bots = {
    white: makeBot({ id: 'white-mind', side: 'w', ...options.white }),
    black: makeBot({ id: 'black-mind', side: 'b', ...options.black }),
  };
  // Always seed the engine: an unseeded rng lets the random blunder roll
  // change a move or a line between runs and makes these tests flaky.
  return new GameEngine(bots, { rng: options.rng ?? createRng(1) });
}

const alwaysBad: MoveClient = {
  id: 'bad',
  complete: async () => 'I do not feel like chess.',
};
const alwaysThrows: MoveClient = {
  id: 'throws',
  complete: async () => {
    throw new Error('Network is down.');
  },
};

describe('GameEngine with the Mock provider', () => {
  it('plays a whole game of legal moves and ends it', async () => {
    const engine = engineWith({ rng: createRng(5) });
    const white = new MockClient(createRng(101));
    const black = new MockClient(createRng(202));

    let guard = 0;
    while (!engine.isOver && guard < 700) {
      const turn = engine.snapshot().turn;
      await engine.playTurn(turn === 'w' ? white : black);
      guard += 1;
    }
    const snapshot = engine.snapshot();

    expect(snapshot.status).toBe('over');
    expect(snapshot.result).not.toBeNull();
    expect(snapshot.moves.length).toBeGreaterThan(9);

    // Replay every recorded move on a fresh board: all of them must be legal.
    const replay = new Chess();
    for (const record of snapshot.moves) {
      expect(record.uci).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
      const applied = replay.move({
        from: record.uci.slice(0, 2),
        to: record.uci.slice(2, 4),
        promotion: record.uci.length > 4 ? record.uci[4] : undefined,
      });
      expect(applied.san).toBe(record.san);
    }
  });

  it('gives both minds real lines and changes their mood during the game', async () => {
    const engine = engineWith({ rng: createRng(11) });
    const clients = {
      w: new MockClient(createRng(303)),
      b: new MockClient(createRng(404)),
    };

    let guard = 0;
    while (!engine.isOver && guard < 700) {
      const turn = engine.snapshot().turn;
      await engine.playTurn(turn === 'w' ? clients.w : clients.b);
      guard += 1;
    }

    const snapshot = engine.snapshot();
    const moods = new Set(snapshot.moves.map((move) => move.moodAfter));
    expect(moods.size).toBeGreaterThanOrEqual(3);
    expect(snapshot.moves.every((move) => move.say.trim().length > 0)).toBe(true);
    expect(snapshot.moves.every((move) => move.reason.trim().length > 0)).toBe(true);
    expect(snapshot.moves.some((move) => move.capturedValue > 0)).toBe(true);
  });

  it('sends the prompt built from the persona and the board', async () => {
    // A high rng value keeps the random blunder roll off, so the line the
    // spy sends is always the line the move keeps.
    const engine = engineWith({ rng: () => 0.999 });
    const seen: ChatMessage[][] = [];
    const spy: MoveClient = {
      id: 'spy',
      complete: async (messages, request) => {
        seen.push(messages);
        return JSON.stringify({
          move: request.legal[0].uci,
          say: 'A line.',
          mood: 'calm',
          reason: 'a reason',
        });
      },
    };

    const turn = await engine.playTurn(spy);
    const messages = seen[0];

    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('THE RULES OF THE GAME');
    expect(messages[0].content).toContain('Test Mind');
    expect(messages[1].role).toBe('user');
    expect(messages[1].content).toContain('YOUR LEGAL MOVES');
    expect(messages[1].content).toContain('FEN:');
    expect(messages[1].content).toContain('Return one JSON object');
    expect(turn.record?.say).toBe('A line.');
  });

  it('counts one model call per move and none for a retry that is not needed', async () => {
    const engine = engineWith({ rng: createRng(2) });
    await engine.playTurn(new MockClient(createRng(7)));
    expect(engine.snapshot().callCount).toBe(1);
    expect(engine.snapshot().moves).toHaveLength(1);
  });

  it('exposes the legal moves for the board in every snapshot', async () => {
    const engine = engineWith();
    expect(engine.snapshot().legal).toHaveLength(20);
    await engine.playTurn(new MockClient(createRng(7)));
    const ucis = engine.snapshot().legal.map((move) => move.uci);
    expect(ucis).toContain('e7e5');
    expect(ucis).not.toContain('e2e4');
  });
});

describe('hand moves in Step mode', () => {
  it('plays a legal hand move with no model call', () => {
    const engine = engineWith();
    const result = engine.playManualMove('e2e4');
    expect(result.record?.source).toBe('manual');
    expect(result.record?.san).toBe('e4');
    expect(result.record?.calls).toBe(0);
    expect(result.record?.reason).toBe('played by hand');
    expect(engine.snapshot().callCount).toBe(0);
    expect(engine.snapshot().moves).toHaveLength(1);
    expect(engine.snapshot().turn).toBe('b');
    expect(engine.snapshot().lastMove).toEqual({ from: 'e2', to: 'e4' });
  });

  it('refuses an illegal hand move and leaves the board alone', () => {
    const engine = engineWith();
    const result = engine.playManualMove('e2e5');
    expect(result.record).toBeNull();
    expect(result.error).toContain('not legal');
    expect(engine.snapshot().moves).toHaveLength(0);
    expect(engine.snapshot().turn).toBe('w');
  });

  it('promotes a pawn with the promotion letter', () => {
    const engine = engineWith();
    for (const uci of ['a2a4', 'h7h5', 'a4a5', 'h5h4', 'a5a6', 'h4h3', 'a6b7', 'h3g2']) {
      const result = engine.playManualMove(uci);
      expect(result.error).toBeUndefined();
    }
    const promotion = engine.playManualMove('b7a8q');
    expect(promotion.error).toBeUndefined();
    expect(promotion.record?.san).toContain('bxa8=Q');
    expect(promotion.record?.source).toBe('manual');
    expect(promotion.record?.capturedValue).toBe(5);
  });

  it('does not move after the game is over', () => {
    const engine = engineWith();
    engine.resign('w');
    const result = engine.playManualMove('e2e4');
    expect(result.done).toBe(true);
    expect(result.record).toBeNull();
    expect(engine.snapshot().moves).toHaveLength(0);
  });
});

describe('the retry and fallback path', () => {
  it('retries once with the error and keeps the second move', async () => {
    const engine = engineWith({
      rng: createRng(1),
      white: { difficulty: { ...difficultyFor('custom'), blunderChance: 0, discipline: 1 } },
    });
    const requests: MoveRequest[] = [];
    let calls = 0;
    const flaky: MoveClient = {
      id: 'flaky',
      complete: async (_messages, request) => {
        requests.push(request);
        calls += 1;
        if (calls === 1) return '{"move":"a1a8","say":"Nope","mood":"calm","reason":"bad"}';
        return JSON.stringify({
          move: request.legal[0].uci,
          say: 'Fine. Take this one.',
          mood: 'tilted',
          reason: 'it is legal',
        });
      },
    };

    const turn = await engine.playTurn(flaky);

    expect(calls).toBe(2);
    expect(requests[1].retryNote).toContain('not one of the legal moves');
    expect(turn.record?.source).toBe('retry');
    expect(turn.record?.calls).toBe(2);
    expect(turn.record?.say).toBe('Fine. Take this one.');
    expect(engine.snapshot().callCount).toBe(2);
    expect(engine.snapshot().moves).toHaveLength(1);
  });

  it('falls back to a legal move when two replies are unusable', async () => {
    const engine = engineWith({ rng: createRng(3) });
    const turn = await engine.playTurn(alwaysBad);

    expect(turn.record?.source).toBe('fallback');
    expect(turn.record?.calls).toBe(2);
    expect(turn.record?.say.length).toBeGreaterThan(0);
    expect(turn.snapshot.moves).toHaveLength(1);
    expect(turn.snapshot.status).toBe('playing');
  });

  it('falls back when the provider throws', async () => {
    const engine = engineWith({ rng: createRng(3) });
    const turn = await engine.playTurn(alwaysThrows);

    expect(turn.record?.source).toBe('fallback');
    expect(turn.error).toContain('Network is down');
    expect(turn.snapshot.moves).toHaveLength(1);
  });

  it('never gets stuck, even with a useless provider for many moves', async () => {
    const engine = engineWith({ rng: createRng(4) });
    for (let i = 0; i < 8; i += 1) {
      const turn = await engine.playTurn(alwaysBad);
      expect(turn.snapshot.moves).toHaveLength(i + 1);
    }
    expect(engine.snapshot().moves).toHaveLength(8);
  });
});

describe('fatal provider errors', () => {
  it('stops the game with a message instead of retrying', async () => {
    const engine = engineWith({ rng: createRng(2) });
    let calls = 0;
    const broken: MoveClient = {
      id: 'broken',
      complete: async () => {
        calls += 1;
        throw new ProviderError('model');
      },
    };
    const turn = await engine.playTurn(broken);

    expect(calls).toBe(1);
    expect(turn.fatal).toBe('The model was not found. Check the model id.');
    expect(turn.record).toBeNull();
    expect(turn.snapshot.moves).toHaveLength(0);
    expect(engine.snapshot().moves).toHaveLength(0);
  });

  it('keeps playing when the error is not fatal, such as a bad reply', async () => {
    const engine = engineWith({ rng: createRng(2) });
    const turn = await engine.playTurn(alwaysBad);
    expect(turn.fatal).toBeUndefined();
    expect(turn.record?.source).toBe('fallback');
  });
});

describe('blunders', () => {
  it('overrides the model move at a bad mood with no discipline', async () => {
    const engine = engineWith({
      rng: () => 0,
      white: { difficulty: { ...difficultyFor('custom'), blunderChance: 1, discipline: 0 } },
    });
    const honest: MoveClient = {
      id: 'honest',
      complete: async (_messages, request) =>
        JSON.stringify({
          move: request.legal[0].uci,
          say: 'I am playing well.',
          mood: 'calm',
          reason: 'it is legal',
        }),
    };

    const turn = await engine.playTurn(honest);
    expect(turn.record?.source).toBe('blunder');
    expect(turn.record?.reason).toBe('lost the thread');
    expect(turn.record?.say).not.toBe('I am playing well.');
  });

  it('does not blunder when the chance is zero', async () => {
    const engine = engineWith({
      rng: () => 0,
      white: { difficulty: { ...difficultyFor('custom'), blunderChance: 0, discipline: 1 } },
    });
    const honest: MoveClient = {
      id: 'honest',
      complete: async (_messages, request) =>
        JSON.stringify({
          move: request.legal[0].uci,
          say: 'Steady.',
          mood: 'calm',
          reason: 'it is legal',
        }),
    };
    const turn = await engine.playTurn(honest);
    expect(turn.record?.source).toBe('model');
  });
});

describe('game controls', () => {
  it('pauses and resumes', () => {
    const engine = engineWith();
    engine.pause();
    expect(engine.snapshot().status).toBe('paused');
    engine.resume();
    expect(engine.snapshot().status).toBe('playing');
  });

  it('records a resignation with a winner', () => {
    const engine = engineWith();
    engine.resign('w');
    const snapshot = engine.snapshot();
    expect(snapshot.status).toBe('over');
    expect(snapshot.winner).toBe('b');
    expect(snapshot.resigned).toBe('w');
    expect(snapshot.result).toContain('resigns');
  });

  it('does not play a move after the game is over', async () => {
    const engine = engineWith();
    engine.resign('b');
    const turn = await engine.playTurn(alwaysBad);
    expect(turn.done).toBe(true);
    expect(turn.record).toBeNull();
    expect(engine.snapshot().moves).toHaveLength(0);
  });

  it('changes the speed', () => {
    const engine = engineWith();
    engine.setSpeed(400);
    expect(engine.snapshot().speedMs).toBe(400);
    engine.setSpeed(1);
    expect(engine.snapshot().speedMs).toBe(120);
  });
});
