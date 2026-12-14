import { ALDOUS_PERSONA, VERA_PERSONA } from '../presets/bots';
import { makeBot } from '../presets/bots';
import { STORAGE_KEYS } from './storage';
import {
  sanitizeArchive,
  sanitizeBot,
  sanitizeBots,
  sanitizePersona,
  sanitizePresets,
  sanitizeSettings,
} from './serialize';
import type { GameArchive } from '../types/archive';

const vera = makeBot('w', VERA_PERSONA, { provider: 'openrouter', model: 'some/model' });

describe('sanitizePersona', () => {
  it('fills a persona from junk', () => {
    const persona = sanitizePersona({ name: 42, archetype: 'dragon', risk: 99, catchphrases: 'nope' });
    expect(persona.name).toBe('Unnamed bot');
    expect(persona.archetype).toBe('other');
    expect(persona.risk).toBe(5);
    expect(persona.catchphrases).toEqual([]);
  });

  it('keeps a good persona', () => {
    expect(sanitizePersona(ALDOUS_PERSONA)).toEqual(ALDOUS_PERSONA);
  });

  it('cuts over-long text', () => {
    const persona = sanitizePersona({ name: 'x'.repeat(80), tagline: 'y'.repeat(200) });
    expect(persona.name.length).toBeLessThanOrEqual(28);
    expect(persona.tagline.length).toBeLessThanOrEqual(60);
  });
});

describe('sanitizeBot', () => {
  it('returns null for junk', () => {
    expect(sanitizeBot('hello', 'w')).toBeNull();
    expect(sanitizeBot(null, 'w')).toBeNull();
    expect(sanitizeBots({ white: 1, black: 2 })).toBeNull();
  });

  it('survives a round trip through JSON', () => {
    const restored = sanitizeBot(JSON.parse(JSON.stringify(vera)), 'w');
    expect(restored).not.toBeNull();
    expect(restored?.persona).toEqual(VERA_PERSONA);
    expect(restored?.provider).toBe('openrouter');
    expect(restored?.model).toBe('some/model');
    expect(restored?.difficulty).toEqual(vera.difficulty);
  });

  it('repairs a broken bot', () => {
    const bot = sanitizeBot(
      {
        persona: { name: 'Patchy' },
        provider: 'not-a-provider',
        avatar: { kind: 'builtin', id: 'banana' },
        difficulty: { preset: 'expert', hintLevel: 99, blunderChance: -4 },
        record: { games: -3, wins: 'x' },
      },
      'b',
    );
    expect(bot?.provider).toBe('mock');
    expect(bot?.avatar.kind).toBe('builtin');
    expect(bot?.difficulty.preset).toBe('expert');
    expect(bot?.difficulty.hintLevel).toBe(3);
    expect(bot?.difficulty.blunderChance).toBe(0);
    expect(bot?.record).toEqual({ games: 0, wins: 0 });
    expect(bot?.side).toBe('b');
  });
});

describe('sanitizeSettings', () => {
  it('falls back to the defaults', () => {
    const settings = sanitizeSettings('nope');
    expect(settings.theme).toBe('dark');
    expect(settings.speedMs).toBe(900);
    expect(settings.costCap).toBe(0);
  });

  it('keeps a light theme and snaps the speed', () => {
    const settings = sanitizeSettings({ theme: 'light', speedMs: 1700, costCap: 40 });
    expect(settings.theme).toBe('light');
    expect(settings.speedMs).toBe(1800);
    expect(settings.costCap).toBe(40);
  });
});

describe('sanitizePresets', () => {
  it('drops junk and duplicate ids', () => {
    const presets = sanitizePresets([
      { id: 'a', name: 'One', bot: vera, savedAt: 1 },
      { id: 'a', name: 'Copy', bot: vera, savedAt: 2 },
      'junk',
      { id: 'b', name: '', bot: vera },
    ]);
    expect(presets).toHaveLength(2);
    expect(presets[0].name).toBe('One');
    expect(presets[1].name).toBe(VERA_PERSONA.name);
  });
});

describe('sanitizeArchive', () => {
  it('reads a saved game', () => {
    const archive: GameArchive = {
      startedAt: 1,
      savedAt: 2,
      status: 'over',
      result: 'White wins by checkmate.',
      winner: 'w',
      resigned: null,
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      callCount: 3,
      speedMs: 900,
      moves: [
        {
          ply: 1,
          side: 'w',
          uci: 'e2e4',
          san: 'e4',
          moodBefore: 'calm',
          moodAfter: 'calm',
          say: 'Here we go.',
          reason: 'space',
          source: 'model',
          calls: 1,
          capturedValue: 0,
          material: { w: 0, b: 0 },
          fromModel: true,
        },
      ],
      bots: { white: vera, black: makeBot('b', ALDOUS_PERSONA) },
      postGame: { w: 'Good game.', b: 'Noted.' },
    };
    const restored = sanitizeArchive(JSON.parse(JSON.stringify(archive)));
    expect(restored?.moves).toHaveLength(1);
    expect(restored?.moves[0].san).toBe('e4');
    expect(restored?.postGame?.w).toBe('Good game.');
    expect(restored?.bots.white.persona.name).toBe(VERA_PERSONA.name);
  });

  it('refuses junk', () => {
    expect(sanitizeArchive(null)).toBeNull();
    expect(sanitizeArchive({ moves: [] })).toBeNull();
  });
});

describe('storage keys', () => {
  it('keep keys out of the saved game data', () => {
    const names = Object.values(STORAGE_KEYS).join(' ');
    expect(names).not.toContain('key');
    expect(names).not.toContain('secret');
  });
});
