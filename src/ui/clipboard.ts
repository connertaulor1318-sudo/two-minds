import * as Clipboard from 'expo-clipboard';
import { getDesktopBridge } from '../state/desktop';

/** Copy text. On the desktop shell use the system clipboard through Electron. */
export async function copyText(text: string): Promise<boolean> {
  const bridge = getDesktopBridge();
  if (bridge?.copyText) {
    try {
      return await bridge.copyText(text);
    } catch {
      // Fall through to the web clipboard.
    }
  }
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
