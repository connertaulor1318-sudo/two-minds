import type { Persona } from './persona';
import type { CharacterProfile } from './profile';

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
 * The numbers a difficulty controls, plus the extra knobs.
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

/** The colours a mind's monogram can use. */
export const MONOGRAM_COLORS = ['blue', 'mint', 'amber', 'violet', 'rose', 'slate'] as const;
export type MonogramColor = (typeof MONOGRAM_COLORS)[number];

export type AvatarChoice =
  | { kind: 'monogram'; color: MonogramColor }
  | { kind: 'photo'; uri: string };

/** The playing record of one mind. */
export interface MindRecord {
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

/** One mind: the player-made bot, ready to sit on White or Black. */
export interface Bot {
  id: string;
  /** The side this copy plays. A saved mind keeps 'w'; the table copy gets its slot side. */
  side: Side;
  persona: Persona;
  avatar: AvatarChoice;
  difficulty: Difficulty;
  provider: ProviderId;
  model: string;
  /** Display name of the chosen model from the provider, kept for offline display. */
  modelName?: string;
  temperature: number;
  /** Custom OpenAI-compatible base url. Only used when provider is "custom". */
  baseUrl?: string;
  record: MindRecord;
  /** Elo rating. Starts at 1200 and changes after finished games against other minds. */
  elo: number;
  /** The local character profile page. */
  profile: CharacterProfile;
}

/** The id of the human player in a human vs persona game. Not a mind in the library. */
export const HUMAN_ID = 'human-player';

export const sideLabel = (side: Side): string => (side === 'w' ? 'White' : 'Black');

export const otherSide = (side: Side): Side => (side === 'w' ? 'b' : 'w');
