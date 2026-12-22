import type { ThemePreference } from '../design/tokens';
import type { ProviderId } from '../types/bot';
import { saveSettings } from './storage';

export type TalkMode = 'full' | 'moves';

/** Small app settings, saved with the rest of the data. */
export interface AppSettings {
  /** Black takes the same provider, model and temperature as White. */
  useSameAsWhite: boolean;
  /** How long a mind waits between moves, in ms. */
  speedMs: number;
  /** Pause the game after this many model calls. 0 means no cap. */
  costCap: number;
  theme: ThemePreference;
  /** Show the local evaluation bar next to the board. */
  showEvalBar: boolean;
  /** Full talk adds an opening and a closing exchange. Moves only keeps talk on moves. */
  talkMode: TalkMode;
  /** Let the AI update its own profile after games. Tournaments update the champion only. */
  profileUpdates: boolean;
  /** Every character uses one default provider and model in games. Own choices are kept. */
  useDefaultModel: boolean;
  defaultProvider: ProviderId;
  defaultModel: string;
  /** Display name of the default model from the provider, kept for offline display. */
  defaultModelName?: string;
  /** Custom gateway base URL for the default model. */
  defaultBaseUrl?: string;
  /** Turn off animations even when the OS does not ask for it. */
  reduceMotion: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  useSameAsWhite: false,
  speedMs: 900,
  costCap: 0,
  theme: 'dark',
  showEvalBar: true,
  talkMode: 'full',
  profileUpdates: true,
  useDefaultModel: false,
  defaultProvider: 'openrouter',
  defaultModel: '',
  reduceMotion: false,
};

let settings: AppSettings = { ...DEFAULT_SETTINGS };
const listeners = new Set<() => void>();

export function getSettings(): AppSettings {
  return settings;
}

/** Replace every setting. Used once, when saved data loads at start. */
export function setSettings(next: AppSettings): void {
  settings = { ...next };
  listeners.forEach((listener) => listener());
}

export function updateSettings(patch: Partial<AppSettings>): void {
  settings = { ...settings, ...patch };
  listeners.forEach((listener) => listener());
  void saveSettings(settings);
}

export function resetSettings(): void {
  setSettings(DEFAULT_SETTINGS);
}

/** Screens that must follow a setting (the theme) subscribe here. */
export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
