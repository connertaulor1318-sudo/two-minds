import {
  ARCHETYPES,
  PERSONA_LIMITS,
  type Archetype,
  type Persona,
  type Risk,
} from '../types/persona';
import type { AvatarChoice, Bot, Difficulty, DifficultyId, ProviderId, Side } from '../types/bot';
import { PROVIDER_ORDER } from '../providers/catalog';
import { DEFAULT_CUSTOM_DIFFICULTY, difficultyFor } from '../logic/difficulty';
import { MOCK_VOICES, voiceForArchetype } from '../mock/voices';
import type { GameArchive } from '../types/archive';
import { AVATAR_FOR_ARCHETYPE } from '../presets/bots';
import { DEFAULT_SETTINGS, type AppSettings } from './settings';

/** Every check here is forgiving: bad data never stops the app from opening. */
const text = (value: unknown, max: number, fallback = ''): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : fallback;

const count = (value: unknown, min: number, max: number, fallback: number): number => {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number * 100) / 100));
};

const flag = (value: unknown): boolean => value === true;

const BUILTIN_FACES = ['mask', 'owl', 'fox', 'knight', 'robot', 'flame'];

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function stringList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLength))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export function sanitizePersona(raw: unknown): Persona {
  const data = asObject(raw) ?? {};
  const archetype = ARCHETYPES.includes(data.archetype as Archetype)
    ? (data.archetype as Archetype)
    : 'other';
  const riskNumber = count(data.risk, 1, 5, 3);
  return {
    name: text(data.name, PERSONA_LIMITS.name) || 'Unnamed bot',
    tagline: text(data.tagline, PERSONA_LIMITS.tagline),
    archetype,
    voice: text(data.voice, PERSONA_LIMITS.voice),
    catchphrases: stringList(data.catchphrases, PERSONA_LIMITS.catchphrases, PERSONA_LIMITS.catchphraseLength),
    risk: riskNumber as Risk,
    angryTriggers: text(data.angryTriggers, PERSONA_LIMITS.field),
    angerStyle: text(data.angerStyle, PERSONA_LIMITS.field),
    proudOf: text(data.proudOf, PERSONA_LIMITS.field),
    vsWeaker: text(data.vsWeaker, PERSONA_LIMITS.field),
    whenLosing: text(data.whenLosing, PERSONA_LIMITS.field),
    whenWinning: text(data.whenWinning, PERSONA_LIMITS.field),
    onCapture: text(data.onCapture, PERSONA_LIMITS.field),
    onLoss: text(data.onLoss, PERSONA_LIMITS.field),
    never: stringList(data.never, PERSONA_LIMITS.neverItems, PERSONA_LIMITS.neverLength),
  };
}

const PRESET_IDS: DifficultyId[] = ['beginner', 'casual', 'club', 'expert', 'custom'];

function sanitizeDifficulty(raw: unknown): Difficulty {
  const data = asObject(raw) ?? {};
  const preset = PRESET_IDS.includes(data.preset as DifficultyId)
    ? (data.preset as DifficultyId)
    : 'club';
  const base = preset === 'custom' ? { ...DEFAULT_CUSTOM_DIFFICULTY } : difficultyFor(preset);
  return {
    preset,
    hintLevel: count(data.hintLevel, 0, 3, base.hintLevel) as 0 | 1 | 2 | 3,
    blunderChance: count(data.blunderChance, 0, 0.6, base.blunderChance),
    memoryPlies: count(data.memoryPlies, 2, 200, base.memoryPlies),
    temperature: count(data.temperature, 0, 1.2, base.temperature),
    discipline: count(data.discipline, 0, 1, base.discipline),
    chattiness: count(data.chattiness, 0, 1, base.chattiness),
  };
}

function sanitizeAvatar(raw: unknown, persona: Persona): AvatarChoice {
  const data = asObject(raw);
  const fallback: AvatarChoice = {
    kind: 'builtin',
    id: AVATAR_FOR_ARCHETYPE[persona.archetype] ?? 'mask',
  };
  if (!data) return fallback;
  if (data.kind === 'photo') {
    const uri = text(data.uri, 2000);
    return uri.length > 0 ? { kind: 'photo', id: 'photo', uri } : fallback;
  }
  const id = text(data.id, 20);
  return BUILTIN_FACES.includes(id) ? { kind: 'builtin', id } : fallback;
}

export function sanitizeBot(raw: unknown, side: Side): Bot | null {
  const data = asObject(raw);
  if (!data) return null;
  const persona = sanitizePersona(data.persona);
  const provider = (PROVIDER_ORDER as readonly string[]).includes(String(data.provider))
    ? (data.provider as ProviderId)
    : 'mock';
  const voiceId = text(data.mockVoiceId, 40);
  const record = asObject(data.record) ?? {};
  const id = text(data.id, 80);
  return {
    id: id.length > 0 ? id : `bot-${persona.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${side}`,
    side,
    persona,
    avatar: sanitizeAvatar(data.avatar, persona),
    difficulty: sanitizeDifficulty(data.difficulty),
    provider,
    model: text(data.model, 120, provider === 'mock' ? 'mock-1' : ''),
    temperature: count(data.temperature, 0, 1.2, 0.7),
    baseUrl: text(data.baseUrl, 300) || undefined,
    mockVoiceId: MOCK_VOICES[voiceId] ? voiceId : voiceForArchetype(persona.archetype),
    record: {
      games: count(record.games, 0, 100000, 0),
      wins: count(record.wins, 0, 100000, 0),
    },
  };
}

export function sanitizeSettings(raw: unknown): AppSettings {
  const data = asObject(raw) ?? {};
  const speed = count(data.speedMs, 400, 1800, DEFAULT_SETTINGS.speedMs);
  return {
    useSameAsWhite: flag(data.useSameAsWhite),
    speedMs: speed >= 1200 ? 1800 : speed <= 600 ? 400 : 900,
    costCap: count(data.costCap, 0, 999, 0),
    theme: data.theme === 'light' ? 'light' : 'dark',
  };
}

export function sanitizeBots(raw: unknown): { white: Bot; black: Bot } | null {
  const data = asObject(raw);
  if (!data) return null;
  const white = sanitizeBot(data.white, 'w');
  const black = sanitizeBot(data.black, 'b');
  if (!white || !black) return null;
  return { white, black };
}

export interface SavedPresetShape {
  id: string;
  name: string;
  bot: Bot;
  savedAt: number;
}

export function sanitizePreset(raw: unknown): SavedPresetShape | null {
  const data = asObject(raw);
  if (!data) return null;
  const bot = sanitizeBot(data.bot, 'w');
  if (!bot) return null;
  const name = text(data.name, 40) || bot.persona.name;
  return {
    id: text(data.id, 80) || `preset-${Date.now()}`,
    name,
    bot,
    savedAt: count(data.savedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
  };
}

export function sanitizePresets(raw: unknown): SavedPresetShape[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const presets: SavedPresetShape[] = [];
  for (const item of raw) {
    const preset = sanitizePreset(item);
    if (!preset || seen.has(preset.id)) continue;
    seen.add(preset.id);
    presets.push(preset);
  }
  return presets;
}

function sanitizeMove(raw: unknown, side: Side): boolean {
  const data = asObject(raw);
  return Boolean(data && typeof data.san === 'string' && typeof data.ply === 'number' && data.side === side);
}

export function sanitizeArchive(raw: unknown): GameArchive | null {
  const data = asObject(raw);
  if (!data) return null;
  const bots = sanitizeBots(data.bots);
  if (!bots) return null;
  const moves = Array.isArray(data.moves)
    ? (data.moves.filter((move) => {
        const record = asObject(move);
        return record && typeof record.san === 'string';
      }) as GameArchive['moves'])
    : [];
  void sanitizeMove;
  const postGame = asObject(data.postGame);
  return {
    startedAt: count(data.startedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    savedAt: count(data.savedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    status: data.status === 'over' ? 'over' : data.status === 'paused' ? 'paused' : 'playing',
    result: typeof data.result === 'string' ? data.result.slice(0, 200) : null,
    winner: data.winner === 'w' || data.winner === 'b' ? data.winner : null,
    resigned: data.resigned === 'w' || data.resigned === 'b' ? data.resigned : null,
    fen: text(data.fen, 120, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    callCount: count(data.callCount, 0, 1000000, 0),
    speedMs: count(data.speedMs, 120, 20000, 900),
    moves,
    bots,
    postGame:
      postGame && (typeof postGame.w === 'string' || typeof postGame.b === 'string')
        ? { w: text(postGame.w, 300), b: text(postGame.b, 300) }
        : null,
  };
}
