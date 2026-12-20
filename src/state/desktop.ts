/**
 * Bridge to the Windows desktop shell (Electron preload).
 * It is missing on Android, iOS and a normal web browser, so every call here
 * falls back to the mobile path.
 */
export interface DesktopStorageBridge {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface DesktopBridge {
  isDesktop: true;
  version?: string;
  storage: DesktopStorageBridge;
  pickPhoto?: () => Promise<string | null>;
  copyText?: (text: string) => Promise<boolean>;
}

export function getDesktopBridge(): DesktopBridge | null {
  try {
    const host = globalThis as unknown as { twomindsDesktop?: DesktopBridge };
    const bridge = host.twomindsDesktop;
    if (!bridge || bridge.isDesktop !== true || !bridge.storage) return null;
    return bridge;
  } catch {
    return null;
  }
}

export function isDesktopApp(): boolean {
  return getDesktopBridge() !== null;
}
