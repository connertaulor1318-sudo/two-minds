import type { ProviderClient } from '../providers/types';
import type { BuildClientInput } from '../providers/registry';
import { ProviderError } from '../providers/errors';
import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import { blankPersona } from '../types/persona';
import { blankProfile, type CharacterProfile } from '../types/profile';
import {
  SHEET_AI_SHAPE,
  buildFormatMessages,
  buildImproveMessages,
  extractSheetJson,
  parseSheetAiReply,
  runSheetAI,
  sheetTextFrom,
} from './sheetAI';
import { parsePersonaSheet } from './sheet';

const PROFILE: Partial<CharacterProfile> = {
  title: 'The Test Bench',
  motto: 'Next.',
  banner: 'frost',
};

const fullReply = (extra: Record<string, unknown> = {}): string =>
  JSON.stringify({
    ...TEST_PERSONA,
    speechStyle: 'Clipped and dry.',
    temperament: 'Cool.',
    humour: 'Dry.',
    fears: 'A lost tempo.',
    chessStyle: 'Quiet builds.',
    ...PROFILE,
    ...extra,
  });

const fakeClient = (reply: string | (() => Promise<string>)): ProviderClient => ({
  id: 'fake',
  label: 'Fake',
  complete: async () => reply instanceof Function ? reply() : reply,
  talk: async () => reply instanceof Function ? reply() : reply,
  completeText: async () => (reply instanceof Function ? reply() : reply),
  testConnection: async () => ({ ok: true, message: 'ok' }),
});

const mockSettings = {
  useDefaultModel: false,
  defaultProvider: 'mock' as const,
  defaultModel: 'mock-1',
};

describe('sheet helper prompts', () => {
  it('format prompt describes the current schema, limits and latest persona rules', () => {
    const messages = buildFormatMessages({ persona: TEST_PERSONA, profile: PROFILE });
    expect(messages).toHaveLength(2);
    const system = messages[0].content;
    const user = messages[1].content;

    expect(system).toContain('JUST TALK');
    expect(system).toContain('NEVER narrates a chess plan');
    expect(system).toContain('"say" is table talk only');
    expect(system).toContain('"reason" is a private note');
    expect(system).toContain('"The player"');
    expect(system).toContain('strict JSON');
    expect(system).toContain('speechStyle');
    expect(system).toContain('angryTriggers');
    expect(system).toContain('moodNote');
    expect(system).toContain('dusk, marble, checker, flame, frost, laurel');
    expect(system).toContain('whole number from 1 to 5');

    expect(user).toContain('CURRENT SHEET');
    expect(user).toContain('NAME: Test Mind');
    expect(user).toContain('TAGLINE: A mind for the test bench.');
    expect(user).toContain('title: The Test Bench');
    expect(user).toContain('Keep the character');
    expect(user).toContain('latest persona sheet format');
    expect(user).toContain(SHEET_AI_SHAPE.slice(0, 40));
  });

  it('improve prompt asks for richer detail and keeps identity and facts', () => {
    const messages = buildImproveMessages({ persona: TEST_PERSONA, profile: PROFILE });
    const system = messages[0].content;
    const user = messages[1].content;

    expect(system).toContain('JUST TALK');
    expect(system).toContain('Keep the name, identity, voice core and every fact');
    expect(system).toContain('clearer, stronger and more distinct');
    expect(system).toContain('"The player"');
    expect(user).toContain('Improve and enrich this character sheet');
    expect(user).toContain('NAME: Test Mind');
    expect(user).toContain('ANGRY_TRIGGERS: A wasted tempo.');
    expect(user).toContain('latest persona sheet format');
  });

  it('sends an older sheet as-is to the model so it can be fixed', () => {
    const old: typeof TEST_PERSONA = {
      ...blankPersona(),
      name: 'Old Mind',
      tagline: 'A sheet from the old system.',
      voice: 'Short lines.',
      risk: 3,
    };
    const format = buildFormatMessages({ persona: old });
    expect(format[1].content).toContain('NAME: Old Mind');
    expect(format[1].content).toContain('TAGLINE: A sheet from the old system.');
    expect(format[1].content).toContain('No profile fields yet.');
  });
});

describe('extractSheetJson', () => {
  it('reads a JSON object inside a code fence with prose around it', () => {
    const raw = 'Here is the sheet:\n```json\n{"name":"Kite","risk":4}\n```\nEnjoy!';
    const result = extractSheetJson(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.name).toBe('Kite');
      expect(result.data.risk).toBe(4);
    }
  });

  it('repairs trailing commas and curly quotes', () => {
    const raw = '{“name”: “Kite”, “risk”: 2, “catchphrases”: [“Faster.”,],}';
    const result = extractSheetJson(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.name).toBe('Kite');
      expect(result.data.catchphrases).toEqual(['Faster.']);
    }
  });

  it('does not stop at a brace inside a string', () => {
    const result = extractSheetJson('{"name":"A {brace} mind","risk":3}');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.name).toBe('A {brace} mind');
  });

  it('gives a useful error when there is no JSON object', () => {
    const result = extractSheetJson('Sorry, I cannot do that.');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('no JSON object');
  });

  it('gives a useful error for invalid JSON', () => {
    const result = extractSheetJson('{"name": "Broken", "risk": }');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('not valid JSON');
  });

  it('rejects a JSON list', () => {
    const result = extractSheetJson('[{"name":"Kite"}]');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('list');
  });

  it('rejects an empty reply', () => {
    const result = extractSheetJson('   ');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('empty');
  });
});

describe('parseSheetAiReply validation', () => {
  it('reads a full reply with persona and profile fields', () => {
    const parsed = parseSheetAiReply(fullReply());
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.persona.name).toBe('Test Mind');
      expect(parsed.persona.speechStyle).toBe('Clipped and dry.');
      expect(parsed.persona.catchphrases).toEqual(['Next.', 'Noted.']);
      expect(parsed.persona.never).toEqual(['Giving up']);
      expect(parsed.profile.title).toBe('The Test Bench');
      expect(parsed.profile.banner).toBe('frost');
      expect(parsed.missing).toEqual([]);
    }
  });

  it('accepts snake_case keys from an older sheet format', () => {
    const parsed = parseSheetAiReply(
      JSON.stringify({
        NAME: 'Old Kite',
        TAGLINE: 'Small and fast.',
        VOICE: 'Quick and bright.',
        SPEECH_STYLE: 'Fast.',
        RISK: 4,
        ANGRY_TRIGGERS: 'Slow play',
      }),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.persona.name).toBe('Old Kite');
      expect(parsed.persona.speechStyle).toBe('Fast.');
      expect(parsed.persona.angryTriggers).toBe('Slow play');
      expect(parsed.persona.risk).toBe(4);
    }
  });

  it('rejects a reply with no name', () => {
    const parsed = parseSheetAiReply(JSON.stringify({ ...TEST_PERSONA, name: '' }));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain('NAME');
  });

  it('rejects a reply with no JSON at all', () => {
    const parsed = parseSheetAiReply('The character is called Test Mind.');
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain('JSON');
  });

  it('rejects a risk outside 1 to 5', () => {
    const parsed = parseSheetAiReply(fullReply({ risk: 9 }));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain('RISK');
  });

  it('rejects a risk that is zero or not a number', () => {
    expect(parseSheetAiReply(fullReply({ risk: 0 })).ok).toBe(false);
    expect(parseSheetAiReply(fullReply({ risk: 'high' })).ok).toBe(false);
  });

  it('rejects catchphrases and never that are not lists or text', () => {
    expect(parseSheetAiReply(fullReply({ catchphrases: { one: 'x' } })).ok).toBe(false);
    const never = parseSheetAiReply(fullReply({ never: [1, { bad: true }] }));
    expect(never.ok).toBe(false);
    if (!never.ok) expect(never.error).toContain('NEVER');
  });

  it('rejects a reply with too few sheet fields', () => {
    const parsed = parseSheetAiReply(JSON.stringify({ name: 'Kite', risk: 3 }));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain('too few');
  });

  it('keeps the current value for a field the reply left out', () => {
    const reply = JSON.parse(fullReply()) as Record<string, unknown>;
    delete reply.voice;
    const parsed = parseSheetAiReply(JSON.stringify(reply), {
      persona: { ...TEST_PERSONA, voice: 'My own voice.' },
      profile: PROFILE,
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.persona.voice).toBe('My own voice.');
      expect(parsed.missing).toContain('VOICE');
      expect(parsed.notes.join(' ')).toContain('VOICE');
    }
  });

  it('ignores unknown extra keys', () => {
    const parsed = parseSheetAiReply(fullReply({ tone: 'dry', favouriteColour: 'blue' }));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.persona).not.toHaveProperty('tone');
      expect(parsed.persona).not.toHaveProperty('favouriteColour');
    }
  });
});

describe('runSheetAI with the Mock provider', () => {
  it('formats a sheet offline and keeps identity', async () => {
    const bot = makeBot({ provider: 'mock', model: 'mock-1', side: 'w' });
    const result = await runSheetAI(
      bot,
      'format',
      { persona: { ...TEST_PERSONA, voice: 'x'.repeat(400) }, profile: PROFILE },
      { settings: mockSettings },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.preview.usedModel).toBe(false);
      expect(result.preview.persona.name).toBe('Test Mind');
      expect(result.preview.persona.voice.length).toBeLessThanOrEqual(200);
      expect(result.preview.profile.title).toBe('The Test Bench');
      expect(result.preview.message).toContain('current format');
    }
  });

  it('improves a thin sheet offline and fills empty fields from its own details', async () => {
    const bot = makeBot({ provider: 'mock', model: 'mock-1' });
    const thin = { ...blankPersona(), name: 'Sparrow', voice: 'Quick and warm.', risk: 2 as const };
    const result = await runSheetAI(
      bot,
      'improve',
      { persona: thin, profile: blankProfile() },
      { settings: mockSettings },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.preview.persona.name).toBe('Sparrow');
      expect(result.preview.persona.voice).toBe('Quick and warm.');
      expect(result.preview.persona.speechStyle.length).toBeGreaterThan(0);
      expect(result.preview.persona.never).toContain('Narrating a chess plan');
      expect(result.preview.usedModel).toBe(false);
      expect(result.preview.message).toContain('improved');
    }
  });

  it('asks for a name when the sheet is blank', async () => {
    const bot = makeBot({ provider: 'mock', model: 'mock-1' });
    const result = await runSheetAI(bot, 'format', { persona: blankPersona() }, { settings: mockSettings });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('name');
  });
});

describe('runSheetAI model resolution and failures', () => {
  it('asks for a model id and points to Settings when the mind has no model', async () => {
    const bot = makeBot({ provider: 'openai', model: '' });
    const result = await runSheetAI(bot, 'format', { persona: TEST_PERSONA }, { settings: mockSettings });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('model id');
      expect(result.error).toContain('Settings');
    }
  });

  it('asks for a key and points to Settings when the provider key is missing', async () => {
    const bot = makeBot({ provider: 'openai', model: 'gpt-4o-mini' });
    const result = await runSheetAI(
      bot,
      'format',
      { persona: TEST_PERSONA },
      { settings: mockSettings, loadKey: async () => null },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('key');
      expect(result.error).toContain('Settings');
    }
  });

  it('asks for a base URL for a custom gateway with none', async () => {
    const bot = makeBot({ provider: 'custom', model: 'my-model', baseUrl: '' });
    const result = await runSheetAI(
      bot,
      'format',
      { persona: TEST_PERSONA },
      { settings: mockSettings, loadKey: async () => 'sk-test' },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('base URL');
  });

  it('uses the default model when the setting is on, with the shared key', async () => {
    const bot = makeBot({ provider: 'mock', model: 'mock-1', side: 'b' });
    const seenKeys: { provider: string; side?: string }[] = [];
    const seenBuilds: BuildClientInput[] = [];
    const result = await runSheetAI(
      bot,
      'format',
      { persona: TEST_PERSONA },
      {
        settings: {
          useDefaultModel: true,
          defaultProvider: 'openai',
          defaultModel: 'gpt-4o-mini',
        },
        loadKey: async (provider, side) => {
          seenKeys.push({ provider, side });
          return 'sk-test';
        },
        build: (input) => {
          seenBuilds.push(input);
          return fakeClient(fullReply());
        },
      },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.preview.usedModel).toBe(true);
      expect(result.preview.persona.name).toBe('Test Mind');
      expect(result.preview.message).toContain('current format');
    }
    expect(seenKeys).toEqual([{ provider: 'openai', side: undefined }]);
    expect(seenBuilds[0].provider).toBe('openai');
    expect(seenBuilds[0].model).toBe('gpt-4o-mini');
    expect(seenBuilds[0].apiKey).toBe('sk-test');
    // The character keeps its own choices.
    expect(bot.provider).toBe('mock');
  });

  it('asks for the default model key when the default model is on and has no key', async () => {
    const bot = makeBot({ provider: 'mock', model: 'mock-1' });
    const result = await runSheetAI(
      bot,
      'improve',
      { persona: TEST_PERSONA },
      {
        settings: {
          useDefaultModel: true,
          defaultProvider: 'openai',
          defaultModel: 'gpt-4o-mini',
        },
        loadKey: async () => null,
      },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('default model');
      expect(result.error).toContain('Settings');
    }
  });

  it('uses the mind own provider, model and side key when the default model is off', async () => {
    const bot = makeBot({ provider: 'crowllm', model: 'claude-haiku-5-5', side: 'w' });
    const seenKeys: { provider: string; side?: string }[] = [];
    const seenBuilds: BuildClientInput[] = [];
    const result = await runSheetAI(
      bot,
      'improve',
      { persona: TEST_PERSONA },
      {
        settings: mockSettings,
        loadKey: async (provider, side) => {
          seenKeys.push({ provider, side });
          return 'ck-test';
        },
        build: (input) => {
          seenBuilds.push(input);
          return fakeClient(fullReply());
        },
      },
    );
    expect(result.ok).toBe(true);
    expect(seenKeys).toEqual([{ provider: 'crowllm', side: 'w' }]);
    expect(seenBuilds[0].provider).toBe('crowllm');
    expect(seenBuilds[0].model).toBe('claude-haiku-5-5');
  });

  it('reports a provider error in plain words', async () => {
    const bot = makeBot({ provider: 'openai', model: 'gpt-4o-mini' });
    const result = await runSheetAI(
      bot,
      'format',
      { persona: TEST_PERSONA },
      {
        settings: mockSettings,
        loadKey: async () => 'sk-test',
        build: () =>
          fakeClient(async () => {
            throw new ProviderError('network');
          }),
      },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('No network. Check the connection.');
  });

  it('reports a plain error when the request cannot be sent', async () => {
    const bot = makeBot({ provider: 'openai', model: 'gpt-4o-mini' });
    const result = await runSheetAI(
      bot,
      'format',
      { persona: TEST_PERSONA },
      {
        settings: mockSettings,
        loadKey: async () => 'sk-test',
        build: () =>
          fakeClient(async () => {
            throw new Error('boom');
          }),
      },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('could not be sent');
  });

  it('gives a useful error when the model reply cannot be used', async () => {
    const bot = makeBot({ provider: 'openai', model: 'gpt-4o-mini' });
    const result = await runSheetAI(
      bot,
      'improve',
      { persona: TEST_PERSONA },
      {
        settings: mockSettings,
        loadKey: async () => 'sk-test',
        build: () => fakeClient('not a sheet'),
      },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('JSON');
  });

  it('uses the current sheet value when the model leaves a field out', async () => {
    const bot = makeBot({ provider: 'openai', model: 'gpt-4o-mini' });
    const reply = JSON.parse(fullReply()) as Record<string, unknown>;
    delete reply.voice;
    const result = await runSheetAI(
      bot,
      'improve',
      { persona: { ...TEST_PERSONA, voice: 'My own voice.' } },
      {
        settings: mockSettings,
        loadKey: async () => 'sk-test',
        build: () => fakeClient(JSON.stringify(reply)),
      },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.preview.persona.voice).toBe('My own voice.');
      expect(result.preview.missing).toContain('VOICE');
    }
  });
});

describe('sheetTextFrom', () => {
  it('writes the persona and profile fields back out as a labelled sheet', () => {
    const text = sheetTextFrom(TEST_PERSONA, PROFILE);
    expect(text).toContain('NAME: Test Mind');
    expect(text).toContain('TITLE: The Test Bench');
    expect(text).toContain('BANNER: frost');
    const parsed = parsePersonaSheet(text);
    expect(parsed.persona.name).toBe('Test Mind');
    expect(parsed.profile.title).toBe('The Test Bench');
    expect(parsed.profile.banner).toBe('frost');
  });
});
