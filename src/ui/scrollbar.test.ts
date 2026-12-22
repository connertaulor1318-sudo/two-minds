import {
  SCROLLBAR,
  clamp,
  scrollOffsetForDrag,
  scrollbarGeometry,
  scrollbarThumbWidth,
} from './scrollbarCore';

describe('custom scrollbar geometry', () => {
  it('hides when the content fits inside the viewport', () => {
    expect(scrollbarGeometry({ viewport: 400, content: 400, offset: 0 }).scrollable).toBe(false);
    expect(scrollbarGeometry({ viewport: 400, content: 320, offset: 0 }).scrollable).toBe(false);
    expect(scrollbarGeometry({ viewport: 400, content: 401, offset: 0 }).scrollable).toBe(false);
    expect(scrollbarGeometry({ viewport: 0, content: 500, offset: 0 }).scrollable).toBe(false);
  });

  it('sizes the thumb to the visible share of the content', () => {
    const half = scrollbarGeometry({ viewport: 400, content: 800, offset: 0 });
    expect(half.scrollable).toBe(true);
    expect(half.track).toBe(400 - SCROLLBAR.inset * 2);
    expect(half.thumb).toBe(half.track / 2);
    expect(half.travel).toBe(half.track / 2);
    expect(half.thumbTop).toBe(SCROLLBAR.inset);
  });

  it('keeps a minimum thumb size for very long content', () => {
    const long = scrollbarGeometry({ viewport: 400, content: 100000, offset: 0 });
    expect(long.thumb).toBe(SCROLLBAR.minThumb);
    expect(long.travel).toBe(long.track - SCROLLBAR.minThumb);
  });

  it('never lets the thumb leave the track', () => {
    const content = 2000;
    const viewport = 400;
    const top = scrollbarGeometry({ viewport, content, offset: 0 });
    const middle = scrollbarGeometry({ viewport, content, offset: 800 });
    const bottom = scrollbarGeometry({ viewport, content, offset: content - viewport });
    const past = scrollbarGeometry({ viewport, content, offset: 999999 });
    expect(top.thumbTop).toBe(SCROLLBAR.inset);
    expect(bottom.thumbTop).toBe(SCROLLBAR.inset + bottom.travel);
    expect(past.thumbTop).toBe(bottom.thumbTop);
    expect(middle.thumbTop).toBeGreaterThan(top.thumbTop);
    expect(middle.thumbTop).toBeLessThan(bottom.thumbTop);
  });

  it('handles a negative offset without moving above the track', () => {
    const geo = scrollbarGeometry({ viewport: 300, content: 900, offset: -50 });
    expect(geo.thumbTop).toBe(SCROLLBAR.inset);
  });
});

describe('custom scrollbar drag and look helpers', () => {
  it('maps a thumb drag to the matching scroll offset', () => {
    const geo = scrollbarGeometry({ viewport: 400, content: 2000, offset: 100 });
    const dragged = scrollOffsetForDrag({
      startOffset: 100,
      delta: geo.travel / 2,
      travel: geo.travel,
      maxScroll: geo.maxScroll,
    });
    expect(dragged).toBe(100 + geo.maxScroll / 2);
  });

  it('clamps the drag to the scroll range', () => {
    const maxScroll = 1600;
    expect(scrollOffsetForDrag({ startOffset: 0, delta: -500, travel: 100, maxScroll })).toBe(0);
    expect(scrollOffsetForDrag({ startOffset: 1600, delta: 500, travel: 100, maxScroll })).toBe(maxScroll);
    expect(scrollOffsetForDrag({ startOffset: 50, delta: 500, travel: 0, maxScroll })).toBe(50);
  });

  it('grows the thumb on hover and drag', () => {
    expect(scrollbarThumbWidth(0, 0)).toBe(SCROLLBAR.width);
    expect(scrollbarThumbWidth(1, 0)).toBe(SCROLLBAR.hoverWidth);
    expect(scrollbarThumbWidth(1, 1)).toBe(SCROLLBAR.dragWidth);
    expect(scrollbarThumbWidth(2, 2)).toBe(SCROLLBAR.dragWidth);
  });

  it('uses quick, subtle animation times and clamps bad values', () => {
    expect(SCROLLBAR.fadeInMs).toBeGreaterThanOrEqual(150);
    expect(SCROLLBAR.fadeOutMs).toBeGreaterThanOrEqual(150);
    expect(SCROLLBAR.emphasisMs).toBeGreaterThanOrEqual(150);
    expect(SCROLLBAR.fadeInMs).toBeLessThanOrEqual(250);
    expect(SCROLLBAR.fadeOutMs).toBeLessThanOrEqual(250);
    expect(SCROLLBAR.emphasisMs).toBeLessThanOrEqual(250);
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(Number.NaN, 2, 8)).toBe(2);
  });
});
