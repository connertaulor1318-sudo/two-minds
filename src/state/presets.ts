import type { Bot, Side } from '../types/bot';
import { otherSide } from '../types/bot';
import { savePresets } from './storage';

/**
 * Saved bots. A preset is one bot with its face, difficulty and personality,
 * ready to drop into either side of a game.
 */
export interface SavedPreset {
  id: string;
  name: string;
  bot: Bot;
  savedAt: number;
}

let presets: SavedPreset[] = [];
let onChange: (() => void) | null = null;

export function setPresets(next: SavedPreset[]): void {
  presets = next;
  onChange?.();
}

function persist(): void {
  void savePresets(presets);
}

export function onPresetsChange(listener: () => void): void {
  onChange = listener;
}

export function getPresets(): SavedPreset[] {
  return presets;
}

export function presetId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `preset-${slug || 'bot'}-${Date.now().toString(36)}`;
}

/** Copy one side into a named preset. The record starts fresh. */
export function savePreset(bot: Bot, name: string, now: number = Date.now()): SavedPreset {
  const cleanName = name.trim().slice(0, 40) || bot.persona.name;
  const preset: SavedPreset = {
    id: presetId(cleanName),
    name: cleanName,
    bot: {
      ...bot,
      side: 'w',
      id: `${bot.id}-preset-${now.toString(36)}`,
      persona: { ...bot.persona, name: bot.persona.name },
      record: { games: 0, wins: 0 },
    },
    savedAt: now,
  };
  presets = [preset, ...presets].slice(0, 50);
  onChange?.();
  persist();
  return preset;
}

export function deletePreset(id: string): void {
  presets = presets.filter((preset) => preset.id !== id);
  onChange?.();
  persist();
}

export function findPreset(id: string): SavedPreset | null {
  return presets.find((preset) => preset.id === id) ?? null;
}

/** The preset as a bot for one side, with a fresh record. */
export function presetAsBot(preset: SavedPreset, side: Side): Bot {
  return {
    ...preset.bot,
    side,
    id: `${preset.bot.id}-${side}`,
    record: { games: 0, wins: 0 },
    persona: { ...preset.bot.persona },
  };
}

export const sideName = (side: Side): string => (side === 'w' ? 'White' : 'Black');
export const oppositeName = (side: Side): string => sideName(otherSide(side));
