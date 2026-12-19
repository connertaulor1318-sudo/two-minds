import type { AvatarChoice } from '../types/bot';
import { blankProfile, type CharacterProfile } from '../types/profile';
import { sanitizeAvatar, sanitizeProfile } from './serialize';
import { readStored, writeStored } from './storage';

const key = 'twominds.v3.player';
interface Player {
  name: string;
  avatar: AvatarChoice;
  profile: CharacterProfile;
  joined: number;
}

let player: Player = { name: 'You', avatar: { kind: 'monogram', color: 'blue' }, profile: blankProfile(), joined: Date.now() };

export function getPlayer(): Player {
  return player;
}

export async function loadPlayer() {
  const stored = await readStored<Partial<Player>>(key);
  player = {
    name: typeof stored?.name === 'string' ? stored.name.trim().slice(0, 28) || 'You' : 'You',
    avatar: sanitizeAvatar(stored?.avatar),
    profile: sanitizeProfile(stored?.profile),
    joined: typeof stored?.joined === 'number' && stored.joined > 0 ? stored.joined : Date.now(),
  };
  if (!stored?.joined) await writeStored(key, player);
}

export function savePlayer(input: Omit<Player, 'joined'>) {
  player = { ...player, name: input.name.trim().slice(0, 28) || 'You', avatar: sanitizeAvatar(input.avatar), profile: sanitizeProfile(input.profile) };
  return writeStored(key, player);
}
