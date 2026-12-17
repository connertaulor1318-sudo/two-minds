import { Chess } from 'chess.js';
import { detectReaction, reactionFallbackLine, resultReaction } from './reaction';
import { makeBot } from '../testing/fixtures';
import type { MoveRecord } from '../types/game';

function record(san: string, capturedValue: number): MoveRecord {
  return {
    ply: 1,
    side: 'w',
    uci: 'a2a4',
    san,
    moodBefore: 'calm',
    moodAfter: 'calm',
    say: '',
    reason: 'played by hand',
    source: 'manual',
    calls: 0,
    capturedValue,
    material: { w: 39, b: 39 },
    fromModel: false,
  };
}

function fenAfter(moves: string[]): { before: string; after: string; san: string } {
  const chess = new Chess();
  const last = moves[moves.length - 1];
  for (let index = 0; index < moves.length - 1; index += 1) chess.move(moves[index]);
  const before = chess.fen();
  const applied = chess.move(last);
  return { before, after: chess.fen(), san: applied.san };
}

describe('detectReaction', () => {
  it('does not react to a quiet move', () => {
    const { before, after, san } = fenAfter(['e4']);
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen: before,
      afterFen: after,
      move: record(san, 0),
      gameOver: false,
      winner: null,
      result: null,
      ply: 1,
    });
    expect(trigger).toBeNull();
  });

  it('reacts to a capture with the real SAN and piece value', () => {
    const { before, after, san } = fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Nxe5']);
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen: before,
      afterFen: after,
      move: record(san, 1),
      gameOver: false,
      winner: null,
      result: null,
      ply: 5,
    });
    expect(trigger?.kind).toBe('capture');
    expect(trigger?.san).toBe('Nxe5');
    expect(trigger?.facts).toContain('Nxe5');
    expect(trigger?.facts).toContain('pawn');
    expect(trigger?.facts).toContain('1 points');
    expect(trigger?.facts).toContain('Evaluation');
  });

  it('reacts to a check before a capture', () => {
    const { before, after, san } = fenAfter(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'g6', 'Qxe5+']);
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen: before,
      afterFen: after,
      move: record(san, 1),
      gameOver: false,
      winner: null,
      result: null,
      ply: 7,
    });
    expect(trigger?.kind).toBe('check');
    expect(trigger?.facts).toContain('check');
    expect(trigger?.facts).toContain(san);
  });

  it('reacts when the player leaves a piece hanging', () => {
    const { before, after, san } = fenAfter(['e4', 'h6', 'Nf3', 'a6', 'Bc4', 'a5', 'Ng5']);
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen: before,
      afterFen: after,
      move: record(san, 0),
      gameOver: false,
      winner: null,
      result: null,
      ply: 7,
    });
    expect(trigger?.kind).toBe('blunder');
    expect(trigger?.facts).toContain('Ng5');
    expect(trigger?.facts).toContain('hanging');
    expect(trigger?.facts).toMatch(/3 points/);
  });

  it('reacts to a material swing from the real eval', () => {
    const chess = new Chess('7k/P7/8/8/8/8/8/4K3 w - - 0 1');
    const beforeFen = chess.fen();
    chess.move('a7a8n');
    const afterFen = chess.fen();
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen,
      afterFen,
      move: record('a8=N', 0),
      gameOver: false,
      winner: null,
      result: null,
      ply: 1,
    });
    expect(trigger?.kind).toBe('material');
    expect(trigger?.facts).toContain('a8=N');
    expect(trigger?.facts).toContain('Evaluation');
    expect(trigger?.evalAfter).toBeLessThan(trigger?.evalBefore ?? 0);
  });

  it('turns the end of the game into a result reaction', () => {
    const { before, after, san } = fenAfter(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']);
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen: before,
      afterFen: after,
      move: record(san, 1),
      gameOver: true,
      winner: 'w',
      result: 'White wins by checkmate.',
      ply: 7,
    });
    expect(trigger?.kind).toBe('result');
    expect(trigger?.facts).toContain('White wins by checkmate.');
    expect(trigger?.facts).toContain('You lost');
    expect(trigger?.winner).toBe('w');
  });
});

describe('reaction lines', () => {
  it('uses the persona sheet words and the real event in the fallback', () => {
    const bot = makeBot({ persona: { ...makeBot().persona, name: 'Dusk', onLoss: 'Noted, that one stings.' } });
    const trigger = detectReaction({
      personaSide: 'b',
      beforeFen: '8/8/8/8/8/8/8/8 w - - 0 1',
      afterFen: '8/8/8/8/8/8/8/8 b - - 0 1',
      move: record('Qxd5', 1),
      gameOver: false,
      winner: null,
      result: null,
      ply: 5,
    });
    expect(trigger?.kind).toBe('capture');
    if (!trigger) return;
    const line = reactionFallbackLine(trigger, bot.persona);
    expect(line).toContain('Qxd5');
    expect(line).toContain('Noted, that one stings.');
  });

  it('builds a result trigger without a move and uses the persona win words', () => {
    const bot = makeBot({ persona: { ...makeBot().persona, name: 'Dusk', whenWinning: 'Told you so.' } });
    const trigger = resultReaction({
      personaSide: 'b',
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      winner: 'b',
      result: 'Black wins by checkmate.',
      ply: 20,
    });
    expect(trigger.kind).toBe('result');
    expect(trigger.winner).toBe('b');
    expect(trigger.facts).toContain('You won');
    const line = reactionFallbackLine(trigger, bot.persona);
    expect(line).toContain('Told you so.');
    expect(line).toContain('Black wins by checkmate.');
  });
});
