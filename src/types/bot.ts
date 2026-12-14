import type { Persona } from './persona';

export type Side = 'w' | 'b';

export const SIDES: readonly Side[] = ['w', 'b'];

export type Mood = 'calm' | 'confident' | 'cocky' | 'tilted' | 'desperate' | 'resigned';

export const MOODS: readonly Mood[] = [
  'calm',
  'confident',
  'cocky',
  'tilted',
  'desperate',
  'resigned',
];

export type PresetId = 'beginner' | 'casual' | 'club' | 'expert' | 'custom';
export type DifficultyId = PresetId;

/**
 * The four numbers a difficulty controls, plus the two extra knobs.
 * hintLevel: 0 = short nudge, 3 = full legal list with captures, checks, material.
 */
export interface Difficulty {
  preset: DifficultyId;
  hintLevel: 0 | 1 | 2 | 3;
  blunderChance: number;
  memoryPlies: number;
  temperature: number;
  discipline: number;
  chattiness: number;
}

export type ProviderId =
  | 'mock'
  | 'openrouter'
  | 'crowllm'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'custom';

export interface AvatarChoice {
  kind: 'builtin' | 'photo';
  /** Built-in drawing id, e.g. "owl". Unused for photos. */
  id: string;
  /** Local photo uri from the phone gallery. */
  uri?: string;
}

export interface Bot {
  id: string;
  side: Side;
  persona: Persona;
  avatar: AvatarChoice;
  difficulty: Difficulty;
  provider: ProviderId;
  model: string;
  temperature: number;
  /** Custom OpenAI-compatible base url. Only used when provider is "custom". */
  baseUrl?: string;
  /** Offline voice pack id. Only used when provider is "mock". */
  mockVoiceId?: string;
  record: { games: number; wins: number };
}

export const sideLabel = (side: Side): string => (side === 'w' ? 'White' : 'Black');

export const otherSide = (side: Side): Side => (side === 'w' ? 'b' : 'w');
