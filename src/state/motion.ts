import { useSyncExternalStore } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { getSettings, subscribeSettings } from './settings';

/**
 * True when the OS asks for reduced motion or the player turned it off in
 * Settings → Appearance. Every animation that can be switched off reads this.
 */
export function useAppReducedMotion(): boolean {
  const system = useReducedMotion();
  const setting = useSyncExternalStore(
    subscribeSettings,
    () => getSettings().reduceMotion === true,
    () => false,
  );
  return Boolean(system) || setting;
}
