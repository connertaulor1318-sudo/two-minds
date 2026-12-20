import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ProviderId, Side } from '../types/bot';
import { getDesktopBridge } from '../state/desktop';

/**
 * On the phone, keys live in the system secure store.
 * On the web target there is no secure store, so they go into this browser's
 * local storage. The Settings screen says so in plain words.
 */
export const keysAreLocalOnly = Platform.OS === 'web';

/** Storage name for one key. Shared keys have no side suffix. */
export function keyName(provider: ProviderId, side?: Side): string {
  return side ? `twominds.key.${provider}.${side}` : `twominds.key.${provider}`;
}

async function readRaw(name: string): Promise<string | null> {
  const bridge = getDesktopBridge();
  if (bridge) return bridge.storage.getItem(name);
  if (Platform.OS === 'web') return AsyncStorage.getItem(name);
  return SecureStore.getItemAsync(name);
}

async function writeRaw(name: string, value: string): Promise<void> {
  const bridge = getDesktopBridge();
  if (bridge) {
    await bridge.storage.setItem(name, value);
    return;
  }
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(name, value);
    return;
  }
  await SecureStore.setItemAsync(name, value);
}

async function removeRaw(name: string): Promise<void> {
  const bridge = getDesktopBridge();
  if (bridge) {
    await bridge.storage.removeItem(name);
    return;
  }
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(name);
    return;
  }
  await SecureStore.deleteItemAsync(name);
}

export async function saveProviderKey(
  provider: ProviderId,
  value: string,
  side?: Side,
): Promise<void> {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    await removeProviderKey(provider, side);
    return;
  }
  await writeRaw(keyName(provider, side), trimmed);
}

export async function removeProviderKey(provider: ProviderId, side?: Side): Promise<void> {
  await removeRaw(keyName(provider, side));
}

/** A side key first, then the shared key. Never returns a value to the screen. */
export async function loadProviderKey(
  provider: ProviderId,
  side?: Side,
): Promise<string | null> {
  if (side) {
    const own = await readRaw(keyName(provider, side));
    if (own && own.trim().length > 0) return own;
  }
  const shared = await readRaw(keyName(provider));
  return shared && shared.trim().length > 0 ? shared : null;
}

export async function hasProviderKey(provider: ProviderId, side?: Side): Promise<boolean> {
  return (await loadProviderKey(provider, side)) !== null;
}

/** True only when this side has its own key, not the shared one. */
export async function hasSideKey(provider: ProviderId, side: Side): Promise<boolean> {
  const own = await readRaw(keyName(provider, side));
  return Boolean(own && own.trim().length > 0);
}

/** Delete every key this app stored. Used by Settings → data reset later. */
export async function removeAllKeys(providers: readonly ProviderId[]): Promise<void> {
  for (const provider of providers) {
    await removeProviderKey(provider);
    await removeProviderKey(provider, 'w');
    await removeProviderKey(provider, 'b');
  }
}
