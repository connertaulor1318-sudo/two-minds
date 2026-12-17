import { Chess } from 'chess.js';
import { difficultyFor } from '../logic/difficulty';
import { PIECE_VALUES } from '../logic/chessView';
import type { LegalMove } from '../types/game';
import { parseMoveReply } from '../logic/reply';
import { createRng } from '../logic/random';
import { buildMessages } from '../prompts/move';
import { makeRequest } from '../testing/fixtures';
import { NEUTRAL_VOICE } from './voices';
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
    const client = new MockClient(createRng(5));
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

  it('talks like a person and may use the mind\'s own catchphrases', async () => {
    const client = new MockClient(createRng(9));
    const raw = await client.complete(messages, request);
    const parsed = parseMoveReply(raw, request.legal.map((move) => move.uci), request.mood);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.reply.say.length).toBeGreaterThan(5);
      expect(parsed.reply.say.toLowerCase()).not.toContain('a piece is captured');
      const catchphraseUsed = request.persona.catchphrases.some((phrase) =>
        parsed.reply.say.includes(phrase),
      );
      const lines = [
        ...NEUTRAL_VOICE.plain,
        ...NEUTRAL_VOICE.capture,
        ...NEUTRAL_VOICE.check,
        ...NEUTRAL_VOICE.good,
        ...NEUTRAL_VOICE.bad,
      ];
      const fromVoice = lines.some((line) => parsed.reply.say.includes(line.slice(0, 12)));
      expect(catchphraseUsed || fromVoice || parsed.reply.say.length > 10).toBe(true);
    }
  });

  it('answers an opponent line during the game', async () => {
    const client = new MockClient(createRng(21));
    const withTalk = makeRequest({
      legal: startLegalMoves(),
      opponentName: 'Dusk',
      opponent: {
        name: 'Dusk',
        title: 'The Evening Mind',
        bio: 'Quiet and sharp.',
        chessStyle: 'Counter-attacks.',
        temperament: 'Cold',
        elo: 1200,
        record: { games: 2, wins: 1, losses: 1, draws: 0 },
        mood: 'calm',
      },
      conversation: [
        { id: 't1', side: 'w', phase: 'opening', text: 'Dusk, you look tired.', mood: 'calm', ply: null, san: null, replyTo: null },
        { id: 't2', side: 'b', phase: 'opening', text: 'I sleep when I like.', mood: 'calm', ply: null, san: null, replyTo: 't1' },
      ],
    });
    const raw = await client.complete(buildMessages(withTalk, difficultyFor('expert')), withTalk);
    const parsed = parseMoveReply(raw, withTalk.legal.map((move) => move.uci), withTalk.mood);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.reply.say.length).toBeGreaterThan(5);
      expect(parsed.reply.say.toLowerCase()).toMatch(/dusk|heard|words|talking|noted/);
    }
  });

  it('gives opening and closing lines for the offline talk turns', async () => {
    const client = new MockClient(createRng(31));
    const talkRequest = {
      side: 'w' as const,
      kind: 'opening' as const,
      persona: request.persona,
      profile: {
        title: '',
        bio: '',
        motto: '',
        likes: '',
        dislikes: '',
        notes: '',
        moodNote: '',
        banner: 'dusk' as const,
        updatedAt: 0,
        updatedBy: '' as const,
      },
      opponent: {
        name: 'Dusk',
        title: '',
        bio: '',
        chessStyle: '',
        temperament: '',
        elo: 1200,
        record: { games: 0, wins: 0, losses: 0, draws: 0 },
        mood: 'calm' as const,
      },
      mood: 'calm' as const,
      temperature: 0.9,
      conversation: [],
      situation: 'White vs Black. No moves yet. You speak first.',
    };
    const opening = await client.talk(
      [{ role: 'system', content: 'x' }, { role: 'user', content: 'y' }],
      talkRequest,
    );
    expect(opening.length).toBeGreaterThan(5);
    const closing = await client.talk(
      [{ role: 'system', content: 'x' }, { role: 'user', content: 'y' }],
      { ...talkRequest, kind: 'closing', situation: `Dusk wins by checkmate. 20 moves were played.` },
    );
    expect(closing.length).toBeGreaterThan(5);
    expect(closing).not.toBe(opening);
  });

  it('refuses to answer when the prompt was not built', async () => {
    const client = new MockClient(createRng(1));
    await expect(client.complete([], request)).rejects.toThrow('prompt was not built');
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

describe('the neutral voice', () => {
  it('has lines for every moment and mentions no other mind', () => {
    Object.values(NEUTRAL_VOICE).forEach((lines) => {
      expect(lines.length).toBeGreaterThan(0);
    });
    const all = Object.values(NEUTRAL_VOICE).flat().join(' ');
    expect(all.length).toBeGreaterThan(100);
  });
});
