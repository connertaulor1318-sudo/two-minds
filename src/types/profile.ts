/** The public character page for one mind. Stored on the phone with the mind. */

export type BannerStyle = 'dusk' | 'marble' | 'checker' | 'flame' | 'frost' | 'laurel';

export const BANNERS: readonly { id: BannerStyle; label: string }[] = [
  { id: 'dusk', label: 'Dusk' },
  { id: 'marble', label: 'Marble' },
  { id: 'checker', label: 'Checkers' },
  { id: 'flame', label: 'Flame' },
  { id: 'frost', label: 'Frost' },
  { id: 'laurel', label: 'Laurel' },
];

export const BANNER_IDS: readonly BannerStyle[] = BANNERS.map((item) => item.id);

export interface CharacterProfile {
  handle?: string;
  gender?: string;
  accent?: string;
  bannerPhoto?: string;
  /** Short title under the name, e.g. "The Clockwork Duelist". */
  title: string;
  /** Public bio, one short paragraph. */
  bio: string;
  /** One-line motto. */
  motto: string;
  likes: string;
  dislikes: string;
  /** The mind's own notes and diary lines. */
  notes: string;
  /** How the mind feels right now, in its own words. */
  moodNote: string;
  banner: BannerStyle;
  updatedAt: number;
  updatedBy: '' | 'player' | 'ai';
}

export const PROFILE_LIMITS = {
  title: 48,
  bio: 420,
  motto: 90,
  likes: 140,
  dislikes: 140,
  notes: 600,
  moodNote: 100,
} as const;

export function blankProfile(): CharacterProfile {
  return {
    title: '',
    bio: '',
    motto: '',
    likes: '',
    dislikes: '',
    notes: '',
    moodNote: '',
    banner: 'dusk',
    updatedAt: 0,
    updatedBy: '',
  };
}

export const DEFAULT_PROFILE: CharacterProfile = blankProfile();
