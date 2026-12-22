import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import { STORAGE_KEYS } from './storage';
import {
  sanitizeArchive,
  sanitizeArchivedMinds,
  sanitizeBot,
  sanitizeBots,
  sanitizeMinds,
  sanitizePersona,
  sanitizeSettings,
  sanitizeTable,
} from './serialize';
import type { GameArchive } from '../types/archive';

const sample = makeBot({ id: 'mind-one', persona: { ...TEST_PERSONA }, provider: 'openrouter', model: 'some/model' });

describe('sanitizePersona', () => {
  it('fills a persona from junk', () => {
    const persona = sanitizePersona({ name: 42, risk: 99, catchphrases: 'nope' });
    expect(persona.name).toBe('Unnamed mind');
    expect(persona.risk).toBe(5);
    expect(persona.catchphrases).toEqual([]);
  });

  it('keeps a good persona', () => {
    expect(sanitizePersona(TEST_PERSONA)).toEqual(TEST_PERSONA);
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
    const restored = sanitizeBot(JSON.parse(JSON.stringify(sample)), 'w');
    expect(restored).not.toBeNull();
    expect(restored?.persona).toEqual(TEST_PERSONA);
    expect(restored?.provider).toBe('openrouter');
    expect(restored?.model).toBe('some/model');
    expect(restored?.difficulty).toEqual(sample.difficulty);
    expect(restored?.avatar).toEqual(sample.avatar);
  });

  it('repairs a broken bot', () => {
    const bot = sanitizeBot(
      {
        persona: { name: 'Patchy' },
        provider: 'not-a-provider',
        avatar: { kind: 'builtin', id: 'owl' },
        difficulty: { preset: 'expert', hintLevel: 99, blunderChance: -4 },
        record: { games: -3, wins: 'x' },
      },
      'b',
    );
    expect(bot?.provider).toBe('mock');
    expect(bot?.avatar).toEqual({ kind: 'monogram', color: 'blue' });
    expect(bot?.difficulty.preset).toBe('expert');
    expect(bot?.difficulty.hintLevel).toBe(3);
    expect(bot?.difficulty.blunderChance).toBe(0);
    expect(bot?.record).toEqual({ games: 0, wins: 0, losses: 0, draws: 0 });
    expect(bot?.elo).toBe(1200);
    expect(bot?.profile.banner).toBe('dusk');
    expect(bot?.side).toBe('b');
  });
});

describe('sanitizeMinds and sanitizeTable', () => {
  it('drops junk and duplicate ids, and forces the library side to w', () => {
    const list = sanitizeMinds([
      { ...sample, side: 'b' },
      { ...sample, persona: { ...TEST_PERSONA, name: 'Copy' } },
      'junk',
      null,
    ]);
    expect(list).toHaveLength(1);
    expect(list[0].side).toBe('w');
  });

  it('returns an empty library for junk', () => {
    expect(sanitizeMinds('nope')).toEqual([]);
    expect(sanitizeMinds(null)).toEqual([]);
  });

  it('reads the two table slots', () => {
    expect(sanitizeTable({ white: 'a', black: 'b' })).toEqual({ white: 'a', black: 'b' });
    expect(sanitizeTable({ white: '', black: 4 })).toEqual({ white: null, black: null });
    expect(sanitizeTable(null)).toEqual({ white: null, black: null });
  });
});

describe('sanitizeArchivedMinds', () => {
  it('reads archived minds, drops junk and duplicate ids, and forces side w', () => {
    const list = sanitizeArchivedMinds([
      { ...sample, side: 'b' },
      { ...sample, persona: { ...TEST_PERSONA, name: 'Copy' } },
      'junk',
      null,
    ]);
    expect(list).toHaveLength(1);
    expect(list[0].side).toBe('w');
    expect(list[0].persona.name).toBe(TEST_PERSONA.name);
  });

  it('returns an empty list for junk', () => {
    expect(sanitizeArchivedMinds('nope')).toEqual([]);
    expect(sanitizeArchivedMinds(null)).toEqual([]);
  });
});

describe('sanitizeSettings', () => {
  it('falls back to the defaults', () => {
    const settings = sanitizeSettings('nope');
    expect(settings.theme).toBe('dark');
    expect(settings.speedMs).toBe(900);
    expect(settings.costCap).toBe(0);
  });

  it('keeps light and system themes and snaps the speed', () => {
    const light = sanitizeSettings({ theme: 'light', speedMs: 1700, costCap: 40 });
    expect(light.theme).toBe('light');
    expect(light.speedMs).toBe(1800);
    expect(light.costCap).toBe(40);
    expect(sanitizeSettings({ theme: 'system' }).theme).toBe('system');
    expect(sanitizeSettings({ theme: 'neon' }).theme).toBe('dark');
  });

  it('keeps the default model settings and repairs junk', () => {
    const saved = sanitizeSettings({
      useDefaultModel: true,
      defaultProvider: 'openai',
      defaultModel: 'gpt-4o-mini',
      defaultBaseUrl: 'https://gateway.example/v1',
    });
    expect(saved.useDefaultModel).toBe(true);
    expect(saved.defaultProvider).toBe('openai');
    expect(saved.defaultModel).toBe('gpt-4o-mini');
    expect(saved.defaultBaseUrl).toBe('https://gateway.example/v1');

    const broken = sanitizeSettings({ useDefaultModel: 'yes', defaultProvider: 'nope', defaultModel: 42 });
    expect(broken.useDefaultModel).toBe(false);
    expect(broken.defaultProvider).toBe('openrouter');
    expect(broken.defaultModel).toBe('');
    expect(broken.defaultBaseUrl).toBeUndefined();
  });

  it('keeps the saved model name and an old model that is no longer listed', () => {
    const saved = sanitizeSettings({
      defaultProvider: 'openai',
      defaultModel: 'old-model-id',
      defaultModelName: 'Old Model Name',
    });
    expect(saved.defaultModel).toBe('old-model-id');
    expect(saved.defaultModelName).toBe('Old Model Name');

    const bot = sanitizeBot({ persona: { name: 'Keeper' }, provider: 'openai', model: 'old-model-id', modelName: 'Old Model Name' }, 'w');
    expect(bot?.model).toBe('old-model-id');
    expect(bot?.modelName).toBe('Old Model Name');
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
      bots: { white: sample, black: makeBot({ id: 'mind-two', side: 'b' }) },
      postGame: { w: 'Good game.', b: 'Noted.' },
    };
    const restored = sanitizeArchive(JSON.parse(JSON.stringify(archive)));
    expect(restored?.moves).toHaveLength(1);
    expect(restored?.moves[0].san).toBe('e4');
    expect(restored?.postGame?.w).toBe('Good game.');
    expect(restored?.bots.white.persona.name).toBe(TEST_PERSONA.name);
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
