/**
 * Web-only CSS that removes every native browser scrollbar. The app draws its
 * own scrollbar on each scroll area, so no white or grey system bar can show.
 */
export const WEB_SCROLLBAR_STYLE_ID = 'twominds-scrollbar-css';

export const WEB_SCROLLBAR_CSS = `
html, body, #root {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}
html::-webkit-scrollbar, body::-webkit-scrollbar, #root::-webkit-scrollbar {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
  background: transparent !important;
}
* {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}
*::-webkit-scrollbar {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
  background: transparent !important;
}
*::-webkit-scrollbar-thumb, *::-webkit-scrollbar-track, *::-webkit-scrollbar-corner {
  background: transparent !important;
}
`;

interface StyleHost {
  getElementById?: (id: string) => unknown;
  createElement?: (tag: string) => {
    id?: string;
    textContent?: string | null;
    setAttribute?: (name: string, value: string) => void;
  };
  head?: { appendChild?: (node: unknown) => void } | null;
}

/** Add the scrollbar CSS once. Safe to call on every render and on native. */
export function installWebScrollbarStyles(): void {
  if (typeof document === 'undefined') return;
  const host = document as unknown as StyleHost;
  if (host.getElementById?.(WEB_SCROLLBAR_STYLE_ID)) return;
  const style = host.createElement?.('style');
  if (!style) return;
  style.id = WEB_SCROLLBAR_STYLE_ID;
  style.setAttribute?.('data-twominds', 'scrollbar');
  style.textContent = WEB_SCROLLBAR_CSS;
  host.head?.appendChild?.(style);
}
