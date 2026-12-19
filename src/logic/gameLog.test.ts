import { makeBot } from '../testing/fixtures';
import type { GameArchive } from '../types/archive';
import type { MoveRecord, MoveSource } from '../types/game';
import { buildLogText, logTitle } from './gameLog';

function move(ply: number, san: string, source: MoveSource, say: string, mood: MoveRecord['moodAfter']): MoveRecord {
  return {
    ply,
    side: ply % 2 === 1 ? 'w' : 'b',
    uci: 'e2e4',
    san,
    moodBefore: 'calm',
    moodAfter: mood,
    say,
    reason: 'it felt right',
    source,
    calls: 1,
    capturedValue: 0,
    material: { w: 0, b: 0 },
    fromModel: source === 'model' || source === 'retry',
  };
}

const archive: GameArchive = {
  startedAt: 1,
  savedAt: 2,
  status: 'over',
  result: 'White wins by checkmate.',
  winner: 'w',
  resigned: null,
  fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  callCount: 7,
  speedMs: 900,
  moves: [
    move(1, 'e4', 'model', 'Watch this.', 'calm'),
    move(2, 'e5', 'retry', 'Noted.', 'confident'),
    move(3, 'Nf3', 'blunder', 'That was tactical.', 'tilted'),
    move(4, 'Nc6', 'fallback', 'My notes are thin.', 'desperate'),
    move(5, 'Bb5', 'manual', '', 'calm'),
  ],
  bots: {
    white: makeBot({ id: 'w', persona: { ...makeBot().persona, name: 'First Light' } }),
    black: makeBot({ id: 'b', side: 'b', persona: { ...makeBot().persona, name: 'Night Shift' } }),
  },
  postGame: { w: 'Curtain.', b: 'A fair game.' },
};

describe('buildLogText', () => {
  it('writes every move with its line, mood and source', () => {
    const text = buildLogText(archive);
    expect(text).toContain('e4');
    expect(text).toContain('Nf3');
    expect(text).toContain('Watch this.');
    expect(text).toContain('model, second try');
    expect(text).toContain('blunder');
    expect(text).toContain('fallback');
    expect(text).toContain('played by hand');
    expect(text).toContain('calm');
    expect(text).toContain('tilted');
    expect(text).toContain('White wins by checkmate.');
    expect(text).toContain('This game made 7 model calls.');
  });

  it('names both minds and their post-game lines', () => {
    const text = buildLogText(archive);
    expect(text).toContain('First Light');
    expect(text).toContain('Night Shift');
    expect(text).toContain('After the game');
    expect(text).toContain('Curtain.');
    expect(text).toContain('A fair game.');
  });

  it('copes with a game that has no moves', () => {
    const text = buildLogText({ ...archive, moves: [], result: null, postGame: null });
    expect(text).toContain('No moves yet.');
    expect(text).toContain('not finished yet');
  });

  it('prints only the post-game line that is present', () => {
    const text = buildLogText({ ...archive, postGame: { w: 'Curtain.', b: '' } });
    expect(text).toContain('Curtain.');
    expect(text).not.toContain('Night Shift: \n');
    const lines = text.split('\n');
    expect(lines[lines.length - 1]).toBe('First Light: Curtain.');
  });

  it('says one call, not one calls', () => {
    expect(buildLogText({ ...archive, callCount: 1 })).toContain('This game made 1 model call.');
  });

  it('has a short title', () => {
    expect(logTitle(archive)).toBe('First Light vs Night Shift');
  });
});
