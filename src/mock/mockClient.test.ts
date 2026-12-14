import { Chess } from 'chess.js';
import { difficultyFor } from '../logic/difficulty';
import { PIECE_VALUES } from '../logic/chessView';
import type { LegalMove } from '../types/game';
import { parseMoveReply } from '../logic/reply';
import { createRng } from '../logic/random';
import { buildMessages } from '../prompts/move';
import { makeRequest } from '../testing/fixtures';
import { MOCK_VOICES, voiceForArchetype } from './voices';
import { MockClient, chooseMockMove } from './mockClient';

/** Real legal moves from the start, because the mock plays real chess. */
function startLegalMoves(): LegalMove[] {
  const chess = new Chess();
  const moves = chess.moves({ verbose: true }) as unknown as {
    from: string;
    to: string;
    promotion?: string;
    san: string;
    captured?: string;
  }[];
  return moves.map((move) => ({
    uci: `${move.from}${move.to}${move.promotion ?? ''}`,
    san: move.san,
    capture: Boolean(move.captured),
    check: move.san.includes('+') || move.san.includes('#'),
    promotion: Boolean(move.promotion),
    capturedValue: move.captured ? PIECE_VALUES[move.captured] ?? 0 : 0,
  }));
}

const request = makeRequest({ legal: startLegalMoves() });
const messages = buildMessages(request, difficultyFor('expert'));

describe('MockClient', () => {
  it('answers with the JSON shape a real model must use', async () => {
    const client = new MockClient('showman', createRng(5));
    const raw = await client.complete(messages, request);
    const parsed = parseMoveReply(raw, request.legal.map((move) => move.uci), request.mood);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(request.legal.map((move) => move.uci)).toContain(parsed.reply.move);
      expect(parsed.reply.say.length).toBeGreaterThan(0);
      expect(parsed.reply.reason.length).toBeGreaterThan(0);
      expect(parsed.reply.mood).toBe('calm');
    }
  });

  it('speaks in the voice of its pack', async () => {
    const client = new MockClient('showman', createRng(9));
    const raw = await client.complete(messages, request);
    const parsed = parseMoveReply(raw, request.legal.map((move) => move.uci), request.mood);
    const voice = MOCK_VOICES.showman;
    const allLines = [
      ...voice.opening,
      ...voice.plain,
      ...voice.capture,
      ...voice.check,
      ...voice.mate,
      ...voice.good,
      ...voice.bad,
      ...voice.taunt,
    ];
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(allLines).toContain(parsed.reply.say);
  });

  it('refuses to answer when the prompt was not built', async () => {
    const client = new MockClient('showman', createRng(1));
    await expect(client.complete([], request)).rejects.toThrow('prompt was not built');
  });

  it('falls back to a voice for the archetype when the id is unknown', async () => {
    const client = new MockClient('does-not-exist', createRng(3));
    const raw = await client.complete(messages, { ...request, persona: { ...request.persona, archetype: 'scholar' } });
    const parsed = parseMoveReply(raw, request.legal.map((move) => move.uci), request.mood);
    expect(parsed.ok).toBe(true);
  });
});

describe('chooseMockMove', () => {
  it('always returns one of the legal moves', () => {
    const rng = createRng(12);
    for (let i = 0; i < 20; i += 1) {
      const move = chooseMockMove(request.fen, request.legal, 3, rng);
      expect(request.legal.map((legal) => legal.uci)).toContain(move.uci);
    }
  });
});

describe('voiceForArchetype', () => {
  it('maps every archetype to an existing pack', () => {
    const archetypes = [
      'attacker',
      'defender',
      'trickster',
      'scholar',
      'bully',
      'nervous-wreck',
      'machine',
      'showman',
      'other',
    ] as const;
    for (const archetype of archetypes) {
      expect(MOCK_VOICES[voiceForArchetype(archetype)]).toBeDefined();
    }
  });
});
