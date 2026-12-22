import { WEB_SCROLLBAR_CSS, WEB_SCROLLBAR_STYLE_ID, installWebScrollbarStyles } from './webScrollbarStyles';

describe('web scrollbar styles', () => {
  it('hides native WebKit, Firefox and legacy scrollbars everywhere', () => {
    expect(WEB_SCROLLBAR_CSS).toContain('*::-webkit-scrollbar');
    expect(WEB_SCROLLBAR_CSS).toContain('display: none !important');
    expect(WEB_SCROLLBAR_CSS).toContain('width: 0 !important');
    expect(WEB_SCROLLBAR_CSS).toContain('scrollbar-width: none !important');
    expect(WEB_SCROLLBAR_CSS).toContain('-ms-overflow-style: none !important');
    expect(WEB_SCROLLBAR_CSS).toContain('html::-webkit-scrollbar');
    expect(WEB_SCROLLBAR_CSS).toContain('body::-webkit-scrollbar');
    expect(WEB_SCROLLBAR_CSS).toContain('#root::-webkit-scrollbar');
  });

  it('adds one style tag and does nothing without a document', () => {
    expect(() => installWebScrollbarStyles()).not.toThrow();
    const added: { id?: string; textContent?: string | null }[] = [];
    const previous = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      getElementById: (id: string) => added.find((node) => node.id === id) ?? null,
      createElement: () => ({ setAttribute: () => undefined }),
      head: { appendChild: (node: { id?: string; textContent?: string | null }) => added.push(node) },
    };
    try {
      installWebScrollbarStyles();
      installWebScrollbarStyles();
      expect(added).toHaveLength(1);
      expect(added[0].id).toBe(WEB_SCROLLBAR_STYLE_ID);
      expect(added[0].textContent).toBe(WEB_SCROLLBAR_CSS);
    } finally {
      (globalThis as { document?: unknown }).document = previous;
    }
  });
});
