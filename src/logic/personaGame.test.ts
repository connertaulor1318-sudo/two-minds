import { GameEngine } from './engine';
import { MockClient } from '../mock/mockClient';
import { createRng } from './random';
import { difficultyFor } from './difficulty';
import { currentPlayers, makeHumanBot } from './human';
import { getPlayer, loadPlayer, savePlayer } from '../state/player';
import { resultReaction } from './reaction';
import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import { HUMAN_ID, otherSide, type Side } from '../types/bot';
import type { EngineState } from '../types/game';
import {
  getMinds,
  recordGameResult,
  resetMinds,
  upsertMind,
} from '../state/minds';
import { getHistory, resetHistoryForTests } from '../state/history';
import { sanitizeBot, sanitizeEngineState, sanitizePausedGames } from '../state/serialize';
import type { PausedGame } from '../state/paused';

describe('player and persona profiles', () => {
  const original = getPlayer();
  const avatar = { kind: 'photo' as const, uri: 'file:///documents/picture.jpg' };
  const profile = { ...original.profile, bio: 'Endgames', handle: 'rook', gender: 'nonbinary',
    accent: '#5865F2', bannerPhoto: 'file:///documents/banner.jpg' };
  const identity = { name: 'Luna', avatar, profile };
  afterEach(async () => { await savePlayer(original); });

  it('restores the saved player from storage without creating a mind', async () => {
    const minds = getMinds();
    await savePlayer(identity);
    await loadPlayer();
    expect(getPlayer()).toEqual({ ...identity, joined: original.joined });
    expect(getMinds()).toEqual(minds);
  });

  it('keeps persona customization through serialization', () => {
    const bot = makeBot({ avatar, profile });
    expect(sanitizeBot(JSON.parse(JSON.stringify(bot)))).toMatchObject({ avatar, profile });
  });

  it('shows the current name and picture in new and resumed games on either side', async () => {
    const state = humanEngine('b').exportState();
    await savePlayer(identity);
    const resumed = GameEngine.fromState({ ...state, bots: currentPlayers(state.bots) });
    for (const human of [humanEngine('w').botFor('w'), resumed.botFor('b')]) {
      expect(human).toMatchObject({ id: HUMAN_ID, persona: { name: 'Luna' }, avatar });
    }
    expect(state.bots.black.persona.name).toBe(original.name);
  });
});

function humanEngine(humanSide: Side = 'w', rngSeed = 7): GameEngine {
  const personaSide = otherSide(humanSide);
  const persona = makeBot({
    id: 'persona-dusk',
    side: personaSide,
    persona: { ...TEST_PERSONA, name: 'Dusk' },
    difficulty: difficultyFor('club'),
  });
  const human = makeHumanBot(humanSide);
  const bots = humanSide === 'w' ? { white: human, black: persona } : { white: persona, black: human };
  return new GameEngine(bots, { rng: createRng(rngSeed), humanSide });
}

function saveRoundTrip(engine: GameEngine, id = 'persona-1'): PausedGame {
  const state: EngineState = JSON.parse(JSON.stringify(engine.exportState())) as EngineState;
  return {
    id,
    kind: 'persona',
    savedAt: 100,
    startedAt: 100,
    whiteName: engine.botFor('w').persona.name,
    blackName: engine.botFor('b').persona.name,
    whiteId: engine.botFor('w').id,
    blackId: engine.botFor('b').id,
    moves: state.moves.length,
    elapsedMs: 1000,
    tournamentId: null,
    tournamentName: null,
    round: null,
    auto: false,
    state,
  };
}

describe('human vs persona turn flow', () => {
  it('lets the human move on their turn and the persona answer with its model', async () => {
    const engine = humanEngine('w');
    const mock = new MockClient(createRng(11));

    const move = engine.playHumanMove('e2e4');
    expect(move.error).toBeUndefined();
    expect(move.record?.side).toBe('w');
    expect(move.record?.source).toBe('manual');

    // The persona's turn: the human cannot move twice.
    const again = engine.playHumanMove('e7e5');
    expect(again.record).toBeNull();
    expect(again.error).toBe('It is not your turn.');

    const reply = await engine.playTurn(mock);
    expect(reply.record?.side).toBe('b');
    expect(reply.record?.san).toBeTruthy();
    expect(engine.snapshot().turn).toBe('w');
    expect(engine.snapshot().moves.map((item) => item.side)).toEqual(['w', 'b']);
    expect(engine.snapshot().moods.b).toBeTruthy();
  });

  it('plays the persona first when the human picks Black', async () => {
    const engine = humanEngine('b');
    const mock = new MockClient(createRng(5));
    expect(engine.nextOpeningSide()).toBe('w');
    await engine.playOpening(mock);
    expect(engine.nextOpeningSide()).toBeNull();
    expect(engine.snapshot().conversation[0]?.side).toBe('w');
    expect(engine.snapshot().conversation[0]?.phase).toBe('opening');

    const first = await engine.playTurn(mock);
    expect(first.record?.side).toBe('w');
    expect(engine.snapshot().turn).toBe('b');
    const human = engine.playHumanMove('e7e5');
    expect(human.record?.side).toBe('b');
    expect(human.error).toBeUndefined();
  });

  it('only the persona speaks an opening line and there is no closing talk turn', async () => {
    const engine = humanEngine('w');
    const mock = new MockClient(createRng(9));
    expect(engine.nextOpeningSide()).toBe('b');
    const opening = await engine.playOpening(mock);
    expect(opening.line?.side).toBe('b');
    expect(engine.nextOpeningSide()).toBeNull();
    expect(engine.snapshot().openingDone).toBe(true);

    engine.resign('w');
    expect(engine.nextClosingSide()).toBeNull();
    expect(engine.snapshot().closingDone).toBe(true);
    expect(engine.snapshot().winner).toBe('b');
  });

  it('tracks the human side through export and restore', () => {
    const engine = humanEngine('b');
    engine.playManualMove('e2e4');
    const state = JSON.parse(JSON.stringify(engine.exportState())) as EngineState;
    expect(state.humanSide).toBe('b');
    const restored = GameEngine.fromState(state);
    expect(restored.human).toBe('b');
    expect(restored.playHumanMove('e7e5').record?.source).toBe('manual');
  });
});

describe('human vs persona chat', () => {
  it('saves the player line and the persona reply in the same conversation', async () => {
    const engine = humanEngine('w');
    const mock = new MockClient(createRng(3));
    engine.playHumanMove('e2e4');
    const humanLine = engine.pushHumanChat('Good luck, Dusk.');
    expect(humanLine?.phase).toBe('chat');
    expect(humanLine?.speaker).toBe('human');
    expect(humanLine?.side).toBe('w');

    const reply = await engine.playChatReply(mock);
    expect(reply.calls).toBe(1);
    expect(reply.line?.phase).toBe('chat');
    expect(reply.line?.side).toBe('b');
    expect(reply.line?.text.length).toBeGreaterThan(3);
    expect(reply.line?.replyTo).toBe(humanLine?.id);
    expect(engine.snapshot().conversation.map((line) => line.phase)).toEqual(['chat', 'chat']);
    expect(engine.snapshot().callCount).toBe(1);
  });

  it('gives a local persona fallback when no client can answer', async () => {
    const engine = humanEngine('w');
    engine.pushHumanChat('Hello?');
    const reply = await engine.playChatReply(null);
    expect(reply.calls).toBe(0);
    expect(reply.line?.phase).toBe('chat');
    expect(reply.line?.text.length).toBeGreaterThan(3);
    expect(engine.snapshot().callCount).toBe(0);
  });

  it('ignores empty chat and chat in a mind vs mind game', () => {
    const engine = humanEngine('w');
    expect(engine.pushHumanChat('   ')).toBeNull();
    const twoMinds = new GameEngine(
      { white: makeBot({ side: 'w' }), black: makeBot({ id: 'b', side: 'b' }) },
      { rng: createRng(1) },
    );
    expect(twoMinds.pushHumanChat('hi')).toBeNull();
  });
});

describe('human vs persona reactions', () => {
  it('saves an in-character reaction tied to the real event', async () => {
    const engine = humanEngine('w');
    const mock = new MockClient(createRng(4));
    engine.playHumanMove('e2e4');
    engine.playManualMove('e7e5');
    const capture = engine.playHumanMove('d1h5');
    expect(capture.error).toBeUndefined();

    const trigger = resultReaction({
      personaSide: 'b',
      fen: engine.snapshot().fen,
      winner: null,
      result: 'Test result.',
      ply: 3,
    });
    const reaction = await engine.playReaction(mock, trigger);
    expect(reaction.calls).toBe(1);
    expect(reaction.line?.phase).toBe('reaction');
    expect(reaction.line?.side).toBe('b');
    expect(reaction.line?.text).toContain('Test result.');
    expect(engine.snapshot().conversation.some((line) => line.phase === 'reaction')).toBe(true);
  });

  it('does not block play: reaction lines stay in the conversation and the next move still works', async () => {
    const engine = humanEngine('w');
    const mock = new MockClient(createRng(8));
    engine.playHumanMove('e2e4');
    engine.playManualMove('a7a6');
    const trigger = resultReaction({
      personaSide: 'b',
      fen: engine.snapshot().fen,
      winner: null,
      result: 'Still playing.',
      ply: 2,
    });
    const pending = engine.playReaction(mock, trigger);
    const next = engine.playHumanMove('d2d4');
    expect(next.error).toBeUndefined();
    await pending;
    expect(engine.snapshot().moves.map((move) => move.san)).toEqual(['e4', 'a6', 'd4']);
    expect(engine.snapshot().conversation.some((line) => line.phase === 'reaction')).toBe(true);
  });
});

describe('human vs persona save, resume and persistence', () => {
  it('restores the board, moves and the full chat after a save', async () => {
    const engine = humanEngine('w');
    const mock = new MockClient(createRng(12));
    engine.playHumanMove('e2e4');
    await engine.playTurn(mock);
    engine.pushHumanChat('Nice start?');
    await engine.playChatReply(mock);
    await engine.playReaction(
      mock,
      resultReaction({
        personaSide: 'b',
        fen: engine.snapshot().fen,
        winner: null,
        result: 'Still playing.',
        ply: 2,
      }),
    );

    const paused = saveRoundTrip(engine);
    const restored = GameEngine.fromState(JSON.parse(JSON.stringify(paused.state)) as EngineState);
    const before = engine.snapshot();
    const after = restored.snapshot();
    expect(after.fen).toBe(before.fen);
    expect(after.moves).toEqual(before.moves);
    expect(after.conversation).toEqual(before.conversation);
    expect(after.conversation.map((line) => line.phase)).toEqual(['move', 'chat', 'chat', 'reaction']);
    expect(after.conversation[1]?.speaker).toBe('human');
    expect(after.conversation[1]?.text).toBe('Nice start?');
    expect(restored.human).toBe('w');

    // The resumed game still takes chat and moves.
    restored.pushHumanChat('Back again.');
    expect(restored.snapshot().conversation[restored.snapshot().conversation.length - 1]?.text).toBe('Back again.');
    const resumedMove = restored.playHumanMove('g1f3');
    expect(resumedMove.record?.san).toBe('Nf3');
  });

  it('keeps persona games, human side and chat through storage sanitizing', () => {
    const engine = humanEngine('w');
    engine.playHumanMove('e2e4');
    engine.pushHumanChat('Hello Dusk.');
    const paused = saveRoundTrip(engine, 'persona-saved');
    const raw = JSON.parse(JSON.stringify([paused])) as unknown;
    const list = sanitizePausedGames(raw);
    expect(list).toHaveLength(1);
    expect(list[0]?.kind).toBe('persona');
    expect(list[0]?.state.humanSide).toBe('w');
    expect(list[0]?.state.conversation[0]?.phase).toBe('chat');
    expect(list[0]?.state.conversation[0]?.speaker).toBe('human');
    expect(list[0]?.state.conversation[0]?.text).toBe('Hello Dusk.');

    const state = sanitizeEngineState(JSON.parse(JSON.stringify(paused.state)) as unknown);
    expect(state?.humanSide).toBe('w');
    const restored = GameEngine.fromState(state as EngineState);
    expect(restored.human).toBe('w');
    expect(restored.snapshot().conversation[0]?.text).toBe('Hello Dusk.');
  });
});

describe('human vs persona result record', () => {
  beforeEach(() => {
    resetMinds();
    resetHistoryForTests();
  });

  it('records the game in history and changes the persona Elo without a human mind', () => {
    upsertMind(makeBot({ id: 'persona-dusk', persona: { ...TEST_PERSONA, name: 'Dusk' } }));
    const result = recordGameResult({
      whiteId: HUMAN_ID,
      blackId: 'persona-dusk',
      whiteName: 'You',
      blackName: 'Dusk',
      winner: 'w',
      result: 'You win by checkmate.',
    });
    expect(result).not.toBeNull();
    expect(getMinds()).toHaveLength(1);
    const persona = getMinds()[0];
    expect(persona?.record.losses).toBe(1);
    expect(persona?.record.games).toBe(1);
    expect(persona?.elo).toBeLessThan(1200);
    const history = getHistory();
    expect(history).toHaveLength(1);
    expect(history[0]?.whiteId).toBe(HUMAN_ID);
    expect(history[0]?.whiteName).toBe('You');
    expect(history[0]?.blackName).toBe('Dusk');
    expect(history[0]?.winner).toBe('w');
  });

  it('counts a persona win and a draw the same way', () => {
    upsertMind(makeBot({ id: 'persona-dusk', persona: { ...TEST_PERSONA, name: 'Dusk' } }));
    recordGameResult({
      whiteId: 'persona-dusk',
      blackId: HUMAN_ID,
      whiteName: 'Dusk',
      blackName: 'You',
      winner: 'w',
      result: 'Dusk wins.',
    });
    expect(getMinds()[0]?.record.wins).toBe(1);
    expect(getMinds()[0]?.elo).toBeGreaterThan(1200);
    recordGameResult({
      whiteId: 'persona-dusk',
      blackId: HUMAN_ID,
      whiteName: 'Dusk',
      blackName: 'You',
      winner: null,
      result: 'Draw.',
    });
    expect(getMinds()[0]?.record.draws).toBe(1);
    expect(getMinds()[0]?.record.games).toBe(2);
    expect(getHistory()).toHaveLength(2);
  });
});
