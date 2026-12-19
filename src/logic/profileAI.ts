import type { Bot } from '../types/bot';
import { blankProfile, type CharacterProfile } from '../types/profile';
import { DEFAULT_TEMPERATURE } from './difficulty';
import {
  autoProfile,
  buildProfileMessages,
  offlineSelfUpdate,
  parseProfileReply,
  type SelfUpdateContext,
} from './profile';
import { buildClient, loadProviderKey } from '../providers';
import { getSettings } from '../state/settings';
import { resolveModel, type ResolvedModel } from './defaultModel';
import { chooseProfileModel } from '../state/profilePicker';

export interface ProfileUpdateResult {
  profile: CharacterProfile;
  /** Model calls this update used. 0 for Mock and local fallbacks. */
  calls: number;
  /** True when a real model wrote the profile. */
  usedModel: boolean;
  note: string;
}

async function callProfileModel(bot: Bot, model: ResolvedModel, mode: 'generate' | 'self', context?: string): Promise<string | null> {
  if (model.provider === 'mock') return null;
  if (model.model.trim().length === 0) return null;
  const key = await loadProviderKey(model.provider, model.fromDefault ? undefined : bot.side).catch(() => null);
  if (!key) return null;
  try {
    const client = buildClient({
      provider: model.provider,
      model: model.model.trim(),
      temperature: DEFAULT_TEMPERATURE,
      apiKey: key,
      baseUrl: model.baseUrl,
    });
    if (!client.completeText) return null;
    const messages = buildProfileMessages({ bot, mode, context });
    return await client.completeText(messages, DEFAULT_TEMPERATURE);
  } catch {
    return null;
  }
}

/** Make or refresh a profile from the persona, using the selected helper model. */
export async function generateProfile(bot: Bot, current?: CharacterProfile): Promise<ProfileUpdateResult> {
  const model = await chooseProfileModel();
  if (!model) return { profile: current ?? bot.profile, calls: 0, usedModel: false, note: '' };
  const raw = await callProfileModel(bot, { ...model, fromDefault: false }, 'generate');
  const { handle, gender, accent, bannerPhoto } = bot.profile ?? blankProfile();
  const base = current ?? { ...autoProfile(bot.persona), handle, gender, accent, bannerPhoto };
  if (raw) {
    const patch = parseProfileReply(raw);
    if (Object.keys(patch).length > 0) {
      const auto = autoProfile(bot.persona);
      return {
        profile: {
          ...auto,
          ...base,
          ...patch,
          updatedAt: Date.now(),
          updatedBy: 'ai',
        },
        calls: 1,
        usedModel: true,
        note: 'The profile was regenerated with the selected model.',
      };
    }
    return {
      profile: { ...autoProfile(bot.persona), ...base, updatedAt: Date.now(), updatedBy: 'ai' },
      calls: 1,
      usedModel: false,
      note: 'The model reply could not be read. A local profile was written instead.',
    };
  }
  return {
    profile: { ...autoProfile(bot.persona), ...base, updatedAt: Date.now(), updatedBy: 'ai' },
    calls: 0,
    usedModel: false,
    note: model.provider === 'mock' ? 'A local profile was written from the character sheet.' : 'A local profile was written. Add a key and model to use AI.',
  };
}

/** Self update after a game: the mind writes its own profile. */
export async function selfUpdateProfile(
  bot: Bot,
  context: SelfUpdateContext,
): Promise<ProfileUpdateResult> {
  const profile = bot.profile && bot.profile.banner ? bot.profile : autoProfile(bot.persona);
  const text = `Result: ${context.result}. Opponent: ${context.opponentName}. Moves: ${context.moves}.${
    context.tournamentName ? ` Tournament: ${context.tournamentName}.` : ''
  }`;
  const raw = await callProfileModel(bot, resolveModel(bot, getSettings()), 'self', text);
  if (raw) {
    const patch = parseProfileReply(raw);
    if (Object.keys(patch).length > 0) {
      return {
        profile: { ...profile, ...patch, updatedAt: Date.now(), updatedBy: 'ai' },
        calls: 1,
        usedModel: true,
        note: 'The mind updated its own profile.',
      };
    }
  }
  const offline = offlineSelfUpdate(profile, bot.persona, context);
  return {
    profile: offline,
    calls: raw ? 1 : 0,
    usedModel: false,
    note: 'The mind wrote a short note in its profile.',
  };
}
