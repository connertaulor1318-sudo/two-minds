import { PERSONA_LIMITS, blankPersona, type Persona, type Risk } from '../types/persona';
import {
  BANNER_IDS,
  PROFILE_LIMITS,
  blankProfile,
  type BannerStyle,
  type CharacterProfile,
} from '../types/profile';
import {
  MONOGRAM_COLORS,
  type AvatarChoice,
  type Bot,
  type Difficulty,
  type DifficultyId,
  type MonogramColor,
  type ProviderId,
  type Side,
} from '../types/bot';
import { PROVIDER_ORDER } from '../providers/catalog';
import { DEFAULT_CUSTOM_DIFFICULTY, DEFAULT_TEMPERATURE, difficultyFor } from '../logic/difficulty';
import { START_ELO, clampElo } from '../logic/elo';
import type { EngineState, MoveRecord, TalkLine } from '../types/game';
import type { GameArchive, GameSummary } from '../types/archive';
import type {
  KnockoutEntry,
  KnockoutRound,
  Tournament,
  TournamentGame,
  TournamentPlayer,
} from '../types/tournament';
import type { ThemePreference } from '../design/tokens';
import { DEFAULT_SETTINGS, type AppSettings } from './settings';
import type { TableSlots } from './minds';
import type { PausedGame } from './paused';

/** Every check here is forgiving: bad data never stops the app from opening. */

const text = (value: unknown, max: number, fallback = ''): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : fallback;

const count = (value: unknown, min: number, max: number, fallback: number): number => {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number * 100) / 100));
};

const flag = (value: unknown, fallback = false): boolean =>
  typeof value === 'boolean' ? value : fallback;

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function stringList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLength))
    .filter((item) => item.trim().length > 0)
    .slice(0, maxItems);
}

const sideOf = (value: unknown): Side | null => (value === 'w' || value === 'b' ? value : null);
const moodOf = (value: unknown, fallback: 'calm' | 'confident' | 'cocky' | 'tilted' | 'desperate' | 'resigned' = 'calm') => {
  const moods = ['calm', 'confident', 'cocky', 'tilted', 'desperate', 'resigned'] as const;
  return (moods as readonly string[]).includes(String(value)) ? (value as (typeof moods)[number]) : fallback;
};

export function sanitizePersona(raw: unknown): Persona {
  const data = asObject(raw) ?? {};
  const riskNumber = count(data.risk, 1, 5, 3);
  return {
    name: text(data.name, PERSONA_LIMITS.name) || 'Unnamed mind',
    tagline: text(data.tagline, PERSONA_LIMITS.tagline),
    voice: text(data.voice, PERSONA_LIMITS.voice),
    speechStyle: text(data.speechStyle, PERSONA_LIMITS.speechStyle),
    temperament: text(data.temperament, PERSONA_LIMITS.temperament),
    humour: text(data.humour, PERSONA_LIMITS.humour),
    fears: text(data.fears, PERSONA_LIMITS.fears),
    chessStyle: text(data.chessStyle, PERSONA_LIMITS.chessStyle),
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

export function sanitizeProfile(raw: unknown): CharacterProfile {
  const data = asObject(raw) ?? {};
  const bannerRaw = text(data.banner, 20);
  const banner: BannerStyle = (BANNER_IDS as readonly string[]).includes(bannerRaw)
    ? (bannerRaw as BannerStyle)
    : 'dusk';
  const updatedBy = data.updatedBy === 'ai' || data.updatedBy === 'player' ? data.updatedBy : '';
  return {
    handle: text(data.handle, 24) || undefined,
    gender: text(data.gender, 48) || undefined,
    accent: typeof data.accent === 'string' && /^#[0-9a-f]{6}$/i.test(data.accent) ? data.accent : undefined,
    bannerPhoto: text(data.bannerPhoto, 2000) || undefined,
    title: text(data.title, PROFILE_LIMITS.title),
    bio: text(data.bio, PROFILE_LIMITS.bio),
    motto: text(data.motto, PROFILE_LIMITS.motto),
    likes: text(data.likes, PROFILE_LIMITS.likes),
    dislikes: text(data.dislikes, PROFILE_LIMITS.dislikes),
    notes: text(data.notes, PROFILE_LIMITS.notes),
    moodNote: text(data.moodNote, PROFILE_LIMITS.moodNote),
    banner,
    updatedAt: count(data.updatedAt, 0, Number.MAX_SAFE_INTEGER, 0),
    updatedBy,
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

export function sanitizeAvatar(raw: unknown): AvatarChoice {
  const data = asObject(raw);
  if (!data) return { kind: 'monogram', color: 'blue' };
  if (data.kind === 'photo') {
    const uri = text(data.uri, 2000);
    if (uri.length > 0) return { kind: 'photo', uri };
    return { kind: 'monogram', color: 'blue' };
  }
  const color = text(data.color, 20);
  if ((MONOGRAM_COLORS as readonly string[]).includes(color)) {
    return { kind: 'monogram', color: color as MonogramColor };
  }
  return { kind: 'monogram', color: 'blue' };
}

export function sanitizeBot(raw: unknown, fallbackSide: Side = 'w'): Bot | null {
  const data = asObject(raw);
  if (!data) return null;
  const persona = sanitizePersona(data.persona);
  if (data.persona === undefined) return null;
  const provider = (PROVIDER_ORDER as readonly string[]).includes(String(data.provider))
    ? (data.provider as ProviderId)
    : 'mock';
  const record = asObject(data.record) ?? {};
  const id = text(data.id, 80);
  const side: Side = data.side === 'b' ? 'b' : data.side === 'w' ? 'w' : fallbackSide;
  const games = count(record.games, 0, 100000, 0);
  return {
    id: id.length > 0 ? id : `mind-${persona.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    side,
    persona,
    avatar: sanitizeAvatar(data.avatar),
    difficulty: sanitizeDifficulty(data.difficulty),
    provider,
    model: text(data.model, 120, provider === 'mock' ? 'mock-1' : ''),
    modelName: text(data.modelName, 160) || undefined,
    temperature: count(data.temperature, 0, 1.2, DEFAULT_TEMPERATURE),
    baseUrl: text(data.baseUrl, 300) || undefined,
    record: {
      games,
      wins: count(record.wins, 0, games, 0),
      losses: count(record.losses, 0, games, 0),
      draws: count(record.draws, 0, games, 0),
    },
    elo: clampElo(count(data.elo, 1, 10000, START_ELO)),
    profile: data.profile === undefined ? blankProfile() : sanitizeProfile(data.profile),
  };
}

export function sanitizeMinds(raw: unknown): Bot[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const list: Bot[] = [];
  for (const item of raw) {
    const mind = sanitizeBot(item, 'w');
    if (!mind || seen.has(mind.id)) continue;
    seen.add(mind.id);
    list.push({ ...mind, side: 'w' });
    if (list.length >= 200) break;
  }
  return list;
}

/** Archived minds use the same shape as the active library. Junk and duplicate ids are dropped. */
export function sanitizeArchivedMinds(raw: unknown): Bot[] {
  return sanitizeMinds(raw);
}

export function sanitizeTable(raw: unknown): TableSlots {
  const data = asObject(raw);
  if (!data) return { white: null, black: null };
  return {
    white: text(data.white, 80) || null,
    black: text(data.black, 80) || null,
  };
}

export function sanitizeSettings(raw: unknown): AppSettings {
  const data = asObject(raw) ?? {};
  const speed = count(data.speedMs, 400, 1800, DEFAULT_SETTINGS.speedMs);
  const theme: ThemePreference =
    data.theme === 'light' || data.theme === 'system' || data.theme === 'dark'
      ? data.theme
      : DEFAULT_SETTINGS.theme;
  return {
    useSameAsWhite: flag(data.useSameAsWhite),
    speedMs: speed >= 1200 ? 1800 : speed <= 600 ? 400 : 900,
    costCap: count(data.costCap, 0, 999, 0),
    theme,
    showEvalBar: flag(data.showEvalBar, true),
    talkMode: data.talkMode === 'moves' ? 'moves' : 'full',
    profileUpdates: flag(data.profileUpdates, true),
    useDefaultModel: flag(data.useDefaultModel),
    defaultProvider: (PROVIDER_ORDER as readonly string[]).includes(String(data.defaultProvider))
      ? (data.defaultProvider as ProviderId)
      : DEFAULT_SETTINGS.defaultProvider,
    defaultModel: text(data.defaultModel, 120, DEFAULT_SETTINGS.defaultModel),
    defaultModelName: text(data.defaultModelName, 160) || undefined,
    defaultBaseUrl: text(data.defaultBaseUrl, 300) || undefined,
    reduceMotion: flag(data.reduceMotion),
  };
}

export function sanitizeBots(raw: unknown): { white: Bot; black: Bot } | null {
  const data = asObject(raw);
  if (!data) return null;
  const white = sanitizeBot(data.white, 'w');
  const black = sanitizeBot(data.black, 'b');
  if (!white || !black) return null;
  return { white: { ...white, side: 'w' }, black: { ...black, side: 'b' } };
}

export function sanitizeMoveRecord(raw: unknown): MoveRecord | null {
  const data = asObject(raw);
  if (!data) return null;
  const uci = text(data.uci, 8);
  const san = text(data.san, 12);
  const side = sideOf(data.side);
  if (!uci || !san || !side) return null;
  const material = asObject(data.material) ?? {};
  const sourceRaw = String(data.source);
  const source = (
    ['model', 'retry', 'blunder', 'fallback', 'resign', 'manual'] as const
  ).includes(sourceRaw as MoveRecord['source'])
    ? (sourceRaw as MoveRecord['source'])
    : 'model';
  return {
    ply: count(data.ply, 1, 10000, 1),
    side,
    uci,
    san,
    moodBefore: moodOf(data.moodBefore),
    moodAfter: moodOf(data.moodAfter),
    say: text(data.say, 400),
    reason: text(data.reason, 200),
    source,
    calls: count(data.calls, 0, 100, 0),
    capturedValue: count(data.capturedValue, 0, 9, 0),
    material: {
      w: count(material.w, 0, 103, 0),
      b: count(material.b, 0, 103, 0),
    },
    fromModel: flag(data.fromModel, source === 'model' || source === 'retry'),
  };
}

export function sanitizeTalkLines(raw: unknown): TalkLine[] {
  if (!Array.isArray(raw)) return [];
  const lines: TalkLine[] = [];
  for (const item of raw) {
    const data = asObject(item);
    if (!data) continue;
    const side = sideOf(data.side);
    const body = text(data.text, 280);
    if (!side || !body) continue;
    const phaseRaw = String(data.phase);
    const phase =
      phaseRaw === 'opening' || phaseRaw === 'closing' || phaseRaw === 'chat' || phaseRaw === 'reaction'
        ? phaseRaw
        : 'move';
    lines.push({
      id: text(data.id, 20) || `t${lines.length + 1}`,
      side,
      phase,
      text: body,
      mood: moodOf(data.mood),
      ply: typeof data.ply === 'number' ? count(data.ply, 1, 10000, 1) : null,
      san: typeof data.san === 'string' ? text(data.san, 12) || null : null,
      replyTo: typeof data.replyTo === 'string' ? text(data.replyTo, 20) || null : null,
      ...(data.speaker === 'human' ? { speaker: 'human' as const } : {}),
    });
    if (lines.length >= 400) break;
  }
  return lines;
}

export function sanitizeArchive(raw: unknown): GameArchive | null {
  const data = asObject(raw);
  if (!data) return null;
  const bots = sanitizeBots(data.bots);
  if (!bots) return null;
  const moves: MoveRecord[] = [];
  if (Array.isArray(data.moves)) {
    for (const item of data.moves) {
      const record = sanitizeMoveRecord(item);
      if (record) moves.push(record);
    }
  }
  const postGame = asObject(data.postGame);
  const eloData = asObject(data.elo);
  const elo = eloData
    ? {
        whiteBefore: count(eloData.whiteBefore, 0, 10000, START_ELO),
        blackBefore: count(eloData.blackBefore, 0, 10000, START_ELO),
        whiteAfter: count(eloData.whiteAfter, 0, 10000, START_ELO),
        blackAfter: count(eloData.blackAfter, 0, 10000, START_ELO),
      }
    : null;
  return {
    startedAt: count(data.startedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    savedAt: count(data.savedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    status: data.status === 'over' ? 'over' : data.status === 'paused' ? 'paused' : 'playing',
    result: typeof data.result === 'string' ? data.result.slice(0, 200) : null,
    winner: sideOf(data.winner),
    resigned: sideOf(data.resigned),
    fen: text(data.fen, 120, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    callCount: count(data.callCount, 0, 1000000, 0),
    speedMs: count(data.speedMs, 120, 20000, 900),
    moves,
    bots,
    postGame:
      postGame && (typeof postGame.w === 'string' || typeof postGame.b === 'string')
        ? { w: text(postGame.w, 300), b: text(postGame.b, 300) }
        : null,
    conversation: Array.isArray(data.conversation) ? sanitizeTalkLines(data.conversation) : undefined,
    elo,
    tournamentName: typeof data.tournamentName === 'string' ? text(data.tournamentName, 60) || null : null,
  };
}

function sanitizeMoodState(raw: unknown): EngineState['moods']['w'] {
  const data = asObject(raw) ?? {};
  return {
    mood: moodOf(data.mood),
    score: count(data.score, -10, 10, 0),
    sincePly: count(data.sincePly, 0, 10000, 0),
    quietPlies: count(data.quietPlies, 0, 10000, 0),
  };
}

export function sanitizeEngineState(raw: unknown): EngineState | null {
  const data = asObject(raw);
  if (!data) return null;
  const bots = sanitizeBots(data.bots);
  if (!bots) return null;
  const moves: MoveRecord[] = [];
  if (Array.isArray(data.moves)) {
    for (const item of data.moves) {
      const record = sanitizeMoveRecord(item);
      if (record) moves.push(record);
    }
  }
  const moods = asObject(data.moods) ?? {};
  const spoken = (value: unknown): Side[] =>
    Array.isArray(value) ? value.filter((item): item is Side => item === 'w' || item === 'b') : [];
  const statusRaw = String(data.status);
  const status: EngineState['status'] =
    statusRaw === 'over' ? 'over' : statusRaw === 'paused' ? 'paused' : 'playing';
  return {
    status,
    result: typeof data.result === 'string' ? data.result.slice(0, 200) : null,
    resigned: sideOf(data.resigned),
    winner: sideOf(data.winner),
    callCount: count(data.callCount, 0, 1000000, 0),
    speedMs: count(data.speedMs, 120, 20000, 900),
    fullTalk: flag(data.fullTalk, true),
    startedAt: count(data.startedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    moves,
    moods: { w: sanitizeMoodState(moods.w), b: sanitizeMoodState(moods.b) },
    conversation: sanitizeTalkLines(data.conversation),
    openingSpoken: spoken(data.openingSpoken),
    closingSpoken: spoken(data.closingSpoken),
    bots,
    fen: text(data.fen, 120, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    orientation: sideOf(data.orientation) ?? undefined,
    humanSide: sideOf(data.humanSide) ?? null,
  };
}

export function sanitizePausedGames(raw: unknown): PausedGame[] {
  if (!Array.isArray(raw)) return [];
  const list: PausedGame[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const data = asObject(item);
    if (!data) continue;
    const state = sanitizeEngineState(data.state);
    if (!state) continue;
    const id = text(data.id, 80);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const kind =
      data.kind === 'tournament' ? 'tournament' : data.kind === 'persona' ? 'persona' : 'table';
    list.push({
      id,
      kind,
      savedAt: count(data.savedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
      startedAt: count(data.startedAt, 0, Number.MAX_SAFE_INTEGER, state.startedAt),
      whiteName: text(data.whiteName, 60, state.bots.white.persona.name),
      blackName: text(data.blackName, 60, state.bots.black.persona.name),
      whiteId: text(data.whiteId, 80, state.bots.white.id),
      blackId: text(data.blackId, 80, state.bots.black.id),
      moves: count(data.moves, 0, 100000, state.moves.length),
      elapsedMs: count(data.elapsedMs, 0, Number.MAX_SAFE_INTEGER, 0),
      tournamentId: text(data.tournamentId, 80) || null,
      tournamentName: text(data.tournamentName, 60) || null,
      round: typeof data.round === 'number' ? count(data.round, 1, 100, 1) : null,
      auto: flag(data.auto, true),
      state,
    });
    if (list.length >= 30) break;
  }
  return list.sort((a, b) => b.savedAt - a.savedAt);
}

function sanitizeTournamentGame(raw: unknown): TournamentGame | null {
  const data = asObject(raw);
  if (!data) return null;
  const id = text(data.id, 120);
  const whiteId = text(data.whiteId, 80);
  const blackId = text(data.blackId, 80);
  if (!id || !whiteId || !blackId) return null;
  const statusRaw = String(data.status);
  const status: TournamentGame['status'] =
    statusRaw === 'over' ? 'over' : statusRaw === 'playing' ? 'playing' : 'pending';
  const eloData = asObject(data.elo);
  const elo = eloData
    ? {
        whiteBefore: count(eloData.whiteBefore, 0, 10000, START_ELO),
        blackBefore: count(eloData.blackBefore, 0, 10000, START_ELO),
        whiteAfter: count(eloData.whiteAfter, 0, 10000, START_ELO),
        blackAfter: count(eloData.blackAfter, 0, 10000, START_ELO),
      }
    : null;
  return {
    id,
    round: count(data.round, 1, 20, 1),
    whiteId,
    blackId,
    whiteName: text(data.whiteName, 60, 'White'),
    blackName: text(data.blackName, 60, 'Black'),
    status,
    result: typeof data.result === 'string' ? data.result.slice(0, 200) : null,
    winner: sideOf(data.winner),
    calls: count(data.calls, 0, 1000000, 0),
    elo,
  };
}

function sanitizeTournament(raw: unknown): Tournament | null {
  const data = asObject(raw);
  if (!data) return null;
  const id = text(data.id, 120);
  if (!id) return null;
  const players: TournamentPlayer[] = [];
  if (Array.isArray(data.players)) {
    for (const item of data.players) {
      const player = asObject(item);
      if (!player) continue;
      const playerId = text(player.id, 80);
      if (!playerId) continue;
      players.push({
        id: playerId,
        name: text(player.name, 60, 'Mind'),
        elo: count(player.elo, 1, 10000, START_ELO),
      });
    }
  }
  if (players.length < 2 || players.length > 8) return null;
  const games: TournamentGame[] = [];
  if (Array.isArray(data.games)) {
    for (const item of data.games) {
      const game = sanitizeTournamentGame(item);
      if (game) games.push(game);
    }
  }
  const bracket: KnockoutRound[] = [];
  if (Array.isArray(data.bracket)) {
    for (const roundRaw of data.bracket) {
      const roundData = asObject(roundRaw);
      if (!roundData || !Array.isArray(roundData.entries)) continue;
      const entries: KnockoutEntry[] = [];
      for (const entryRaw of roundData.entries) {
        const entry = asObject(entryRaw);
        if (!entry) continue;
        if (entry.kind === 'bye') {
          const mindId = text(entry.mindId, 80);
          if (mindId) entries.push({ kind: 'bye', mindId });
        } else {
          const gameId = text(entry.gameId, 120);
          if (gameId) entries.push({ kind: 'game', gameId });
        }
      }
      bracket.push({ round: count(roundData.round, 1, 20, 1), entries });
    }
  }
  const statusRaw = String(data.status);
  const status: Tournament['status'] =
    statusRaw === 'over' ? 'over' : statusRaw === 'paused' ? 'paused' : 'running';
  return {
    id,
    name: text(data.name, 48, 'Two Minds Cup'),
    format: data.format === 'roundRobin' ? 'roundRobin' : 'knockout',
    createdAt: count(data.createdAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    updatedAt: count(data.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    players,
    games,
    bracket,
    status,
    championId: text(data.championId, 80) || null,
    callBudget: count(data.callBudget, 0, 100000, 0),
    currentGameId: text(data.currentGameId, 120) || null,
  };
}

export function sanitizeTournaments(raw: unknown): Tournament[] {
  if (!Array.isArray(raw)) return [];
  const list: Tournament[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const tournament = sanitizeTournament(item);
    if (!tournament || seen.has(tournament.id)) continue;
    seen.add(tournament.id);
    list.push(tournament);
    if (list.length >= 30) break;
  }
  return list;
}

export function sanitizeHistory(raw: unknown): GameSummary[] {
  if (!Array.isArray(raw)) return [];
  const list: GameSummary[] = [];
  for (const item of raw) {
    const data = asObject(item);
    if (!data) continue;
    const whiteId = text(data.whiteId, 80);
    const blackId = text(data.blackId, 80);
    if (!whiteId || !blackId) continue;
    list.push({
      id: text(data.id, 80) || `game-${list.length}`,
      at: count(data.at, 0, Number.MAX_SAFE_INTEGER, 0),
      whiteId,
      blackId,
      whiteName: text(data.whiteName, 60, 'White'),
      blackName: text(data.blackName, 60, 'Black'),
      winner: sideOf(data.winner),
      result: text(data.result, 200),
      whiteEloBefore: count(data.whiteEloBefore, 1, 10000, START_ELO),
      blackEloBefore: count(data.blackEloBefore, 1, 10000, START_ELO),
      whiteEloAfter: count(data.whiteEloAfter, 1, 10000, START_ELO),
      blackEloAfter: count(data.blackEloAfter, 1, 10000, START_ELO),
      tournamentId: text(data.tournamentId, 80) || null,
      tournamentName: text(data.tournamentName, 60) || null,
    });
    if (list.length >= 100) break;
  }
  return list;
}

/** A blank draft for a brand-new mind in the editor. Never saved until the player presses Save. */
export function emptyPersona(): Persona {
  return blankPersona();
}
