import type { Bot, Mood } from '../types/bot';
import {
  BANNER_IDS,
  PROFILE_LIMITS,
  blankProfile,
  type BannerStyle,
  type CharacterProfile,
} from '../types/profile';
import type { ChatMessage } from '../types/game';
import type { Persona } from '../types/persona';

const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();

const pick = <T>(items: readonly T[], seed: number): T => items[Math.abs(Math.round(seed)) % items.length];

/** Choose a banner from the mind's risk and name, so every mind looks different by default. */
export function defaultBannerFor(persona: Persona): BannerStyle {
  const seed = (persona.name.charCodeAt(0) || 0) + persona.risk * 3;
  return pick(BANNER_IDS, seed);
}

/** Build a full local profile from the persona alone. No network, no model call. */
export function autoProfile(persona: Persona): CharacterProfile {
  const name = clean(persona.name) || 'Unnamed mind';
  const title = clean(persona.tagline).length > 0 ? clean(persona.tagline).slice(0, PROFILE_LIMITS.title) : 'New challenger';
  const style = clean(persona.chessStyle) || clean(persona.voice) || 'Plays by feel and by temper.';
  const bioSource =
    clean(persona.voice) ||
    clean(persona.tagline) ||
    'A new mind on the board. Its story is still being written.';
  const bio = `${name} plays chess the way a person lives: with habits, moods and a point of view. ${bioSource}`.slice(
    0,
    PROFILE_LIMITS.bio,
  );
  const motto =
    persona.catchphrases[0] ??
    (clean(persona.proudOf) ? clean(persona.proudOf).slice(0, PROFILE_LIMITS.motto) : 'One board. One story.');
  return {
    title,
    bio,
    motto: motto.slice(0, PROFILE_LIMITS.motto),
    likes: clean(persona.proudOf).slice(0, PROFILE_LIMITS.likes),
    dislikes: clean(persona.angryTriggers).slice(0, PROFILE_LIMITS.dislikes),
    notes: '',
    moodNote: 'Ready for the next game.',
    banner: defaultBannerFor(persona),
    updatedAt: Date.now(),
    updatedBy: 'ai',
  };
}

/** Trim a partial profile patch to the limits. */
export function clipProfilePatch(raw: Partial<CharacterProfile>): Partial<CharacterProfile> {
  const out: Partial<CharacterProfile> = {};
  if (typeof raw.title === 'string') out.title = clean(raw.title).slice(0, PROFILE_LIMITS.title);
  if (typeof raw.bio === 'string') out.bio = clean(raw.bio).slice(0, PROFILE_LIMITS.bio);
  if (typeof raw.motto === 'string') out.motto = clean(raw.motto).slice(0, PROFILE_LIMITS.motto);
  if (typeof raw.likes === 'string') out.likes = clean(raw.likes).slice(0, PROFILE_LIMITS.likes);
  if (typeof raw.dislikes === 'string') out.dislikes = clean(raw.dislikes).slice(0, PROFILE_LIMITS.dislikes);
  if (typeof raw.notes === 'string') out.notes = clean(raw.notes).slice(0, PROFILE_LIMITS.notes);
  if (typeof raw.moodNote === 'string') out.moodNote = clean(raw.moodNote).slice(0, PROFILE_LIMITS.moodNote);
  if (raw.banner && (BANNER_IDS as readonly string[]).includes(raw.banner)) out.banner = raw.banner;
  return out;
}

/** Read a profile JSON reply from a model. Never throws. */
/** Merge a manual edit into a profile and mark it as written by the player. */
export function withPlayerEdit(
  profile: CharacterProfile | undefined,
  patch: Partial<CharacterProfile>,
): CharacterProfile {
  return {
    ...blankProfile(),
    ...(profile ?? {}),
    ...patch,
    updatedAt: Date.now(),
    updatedBy: 'player',
  };
}

/** Keep the profile as written by the player or a model; only a blank profile falls back to autoProfile. */
export function profileForSave(profile: CharacterProfile | undefined, persona: Persona): CharacterProfile {
  if (profile && profile.updatedBy !== '') return profile;
  return autoProfile(persona);
}

/** Read a profile JSON reply from a model. Never throws. */
export function parseProfileReply(raw: string): Partial<CharacterProfile> {
  const text = raw.replace(/```[a-zA-Z]*\n?/g, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return {};
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const data = parsed as Record<string, unknown>;
    const raw_patch: Partial<CharacterProfile> = {};
    const textKeys: (keyof CharacterProfile)[] = ['title', 'bio', 'motto', 'likes', 'dislikes', 'notes', 'moodNote'];
    for (const key of textKeys) {
      if (typeof data[key] === 'string') (raw_patch as Record<string, unknown>)[key] = data[key];
    }
    if (typeof data.banner === 'string') {
      const b = data.banner.trim().toLowerCase();
      const found = BANNER_IDS.find((id) => b.includes(id) || (id === 'checker' && b.includes('check')));
      if (found) raw_patch.banner = found;
    }
    return clipProfilePatch(raw_patch);
  } catch {
    return {};
  }
}

export const PROFILE_SHAPE =
  '{"title":"short title","bio":"two or three sentences","motto":"one line","likes":"a, b, c","dislikes":"a, b, c","notes":"notes in first person","moodNote":"one short line","banner":"dusk"}' as const;

export interface ProfilePromptInput {
  bot: Pick<Bot, 'persona' | 'profile' | 'elo' | 'record'>;
  mode: 'generate' | 'self';
  /** Extra facts for a self update: result, opponent, tournament. */
  context?: string;
}

/** Messages for a model call that writes or updates a mind's profile. */
export function buildProfileMessages(input: ProfilePromptInput): ChatMessage[] {
  const { bot, mode, context } = input;
  const p = bot.persona;
  const lines = [
    mode === 'generate'
      ? 'Write a character profile page for this chess mind.'
      : 'Update your own character profile page after a game. Keep what still fits and change what the game changed.',
    '',
    'THE MIND',
    `Name: ${p.name}`,
    `Tagline: ${p.tagline}`,
    `Voice: ${p.voice}`,
    p.speechStyle ? `Speech habits: ${p.speechStyle}` : '',
    p.temperament ? `Temperament: ${p.temperament}` : '',
    p.humour ? `Humour: ${p.humour}` : '',
    p.fears ? `Fears: ${p.fears}` : '',
    p.chessStyle ? `Chess style: ${p.chessStyle}` : '',
    `Risk: ${p.risk} of 5`,
    p.proudOf ? `Proud of: ${p.proudOf}` : '',
    `Elo: ${bot.elo}. Record: ${bot.record.wins} wins, ${bot.record.losses} losses, ${bot.record.draws} draws.`,
    '',
    'CURRENT PROFILE',
    `Title: ${bot.profile.title}`,
    `Bio: ${bot.profile.bio}`,
    `Motto: ${bot.profile.motto}`,
    `Likes: ${bot.profile.likes}`,
    `Dislikes: ${bot.profile.dislikes}`,
    `Notes: ${bot.profile.notes}`,
    `Mood: ${bot.profile.moodNote}`,
    `Banner: ${bot.profile.banner}`,
  ].filter((line) => line.length > 0);

  if (context) {
    lines.push('', 'WHAT JUST HAPPENED', context);
  }

  lines.push(
    '',
    'RULES',
    '- Sound like the mind, not like a chess engine. No numbers except the record above.',
    '- Write about feelings, habits and the game like a person. Do not describe moves or plans. Do not copy the labels above into the profile.',
    '- The bio is public, in third person. The notes are the mind\'s own diary, in first person.',
    '- Keep every field short enough for a phone card.',
    '- banner must be one of: dusk, marble, checker, flame, frost, laurel.',
    '',
    'Return one JSON object and nothing else:',
    PROFILE_SHAPE,
  );

  return [
    {
      role: 'system',
      content:
        'You write short character profiles for chess minds in a phone app called Two Minds. Plain text inside JSON strings. No markdown.',
    },
    { role: 'user', content: lines.join('\n') },
  ];
}

export interface SelfUpdateContext {
  outcome: 'win' | 'loss' | 'draw';
  opponentName: string;
  result: string;
  moves: number;
  tournamentName?: string | null;
}

/** Offline self update. Used for Mock mode and as a fallback. No model call. */
export function offlineSelfUpdate(
  profile: CharacterProfile,
  persona: Persona,
  context: SelfUpdateContext,
): CharacterProfile {
  const stamp = new Date().toISOString().slice(0, 10);
  const where = context.tournamentName ? ` in ${context.tournamentName}` : '';
  const line =
    context.outcome === 'win'
      ? `Beat ${context.opponentName}${where} after ${context.moves} moves. ${persona.whenWinning || 'The work paid off.'}`
      : context.outcome === 'draw'
        ? `Drew with ${context.opponentName}${where} after ${context.moves} moves. A fair split.`
        : `Lost to ${context.opponentName}${where} after ${context.moves} moves. ${persona.whenLosing || 'I will be back.'}`;
  const diary = clean(line).slice(0, 160);
  const notes = `${diary} [${stamp}]${profile.notes.trim().length > 0 ? `\n${profile.notes.trim()}` : ''}`.slice(
    0,
    PROFILE_LIMITS.notes,
  );
  const moodNote =
    context.outcome === 'win'
      ? (persona.whenWinning || 'Pleased with that one.').slice(0, PROFILE_LIMITS.moodNote)
      : context.outcome === 'draw'
        ? 'Evenly matched, for now.'
        : (persona.whenLosing || 'Not my day. Next time.').slice(0, PROFILE_LIMITS.moodNote);
  return {
    ...profile,
    title: profile.title || autoProfile(persona).title,
    bio: profile.bio || autoProfile(persona).bio,
    motto: profile.motto || autoProfile(persona).motto,
    banner: (BANNER_IDS as readonly string[]).includes(profile.banner) ? profile.banner : defaultBannerFor(persona),
    notes,
    moodNote,
    updatedAt: Date.now(),
    updatedBy: 'ai',
  };
}

/** Build a profile from a sheet patch, filling any gaps with the offline generator. */
export function mergeProfilePatch(
  base: CharacterProfile | undefined,
  persona: Persona,
  patch: Partial<CharacterProfile>,
): CharacterProfile {
  const auto = autoProfile(persona);
  const start = base ?? auto;
  return {
    ...blankProfile(),
    ...auto,
    ...start,
    ...clipProfilePatch(patch),
    updatedAt: Date.now(),
  };
}

export type { Mood };
