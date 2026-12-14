import { ALDOUS_PERSONA, makeBot, VERA_PERSONA } from '../presets/bots';
import { deletePreset, findPreset, getPresets, presetAsBot, savePreset, setPresets } from './presets';

const vera = makeBot('w', VERA_PERSONA, { id: 'bot-vera', record: { games: 9, wins: 4 } });
const aldous = makeBot('b', ALDOUS_PERSONA, { id: 'bot-aldous' });

describe('saved presets', () => {
  beforeEach(() => setPresets([]));

  it('saves the current bot as a named preset', () => {
    const preset = savePreset(vera, 'Vera the loud');
    expect(preset.name).toBe('Vera the loud');
    expect(preset.bot.persona.name).toBe('Vera Vandal');
    expect(preset.bot.record).toEqual({ games: 0, wins: 0 });
    expect(getPresets()).toHaveLength(1);
    expect(findPreset(preset.id)?.name).toBe('Vera the loud');
  });

  it('uses the bot name when the preset name is blank', () => {
    const preset = savePreset(aldous, '   ');
    expect(preset.name).toBe('Brother Aldous');
  });

  it('loads a preset into a side with a clean record', () => {
    const preset = savePreset(aldous, 'Aldous');
    const bot = presetAsBot(preset, 'b');
    expect(bot.side).toBe('b');
    expect(bot.id).toContain('-b');
    expect(bot.record).toEqual({ games: 0, wins: 0 });
    expect(bot.persona.name).toBe('Brother Aldous');
    expect(bot.persona).not.toBe(preset.bot.persona);
  });

  it('deletes a preset', () => {
    const preset = savePreset(vera, 'Gone');
    deletePreset(preset.id);
    expect(getPresets()).toHaveLength(0);
    expect(findPreset(preset.id)).toBeNull();
  });

  it('keeps the newest first and stops at 50', () => {
    for (let index = 0; index < 55; index += 1) {
      savePreset(vera, `Vera ${index}`);
    }
    expect(getPresets()).toHaveLength(50);
    expect(getPresets()[0].name).toBe('Vera 54');
  });
});
