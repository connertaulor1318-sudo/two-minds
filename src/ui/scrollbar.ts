/**
 * Pure geometry and timing helpers for the custom overlay scrollbar.
 * The visual component and the native/web views read the same numbers, so the
 * sizing and drag maths can be tested without a renderer.
 */
export const SCROLLBAR = {
  /** Gap between the top/bottom of the viewport and the scrollbar track. */
  inset: 4,
  /** Gap between the scrollbar and the right edge of its viewport. */
  edge: 3,
  /** Width of the invisible area that accepts pointer and touch events. */
  hitWidth: 12,
  /** Thumb width when idle. */
  width: 4,
  /** Thumb width while the pointer rests inside the scroll area. */
  hoverWidth: 6,
  /** Thumb width while the thumb is dragged. */
  dragWidth: 7,
  /** Smallest thumb length, so short content is still easy to grab. */
  minThumb: 32,
  /** Right padding for content that has no padding of its own. */
  gutter: 10,
  fadeInMs: 160,
  fadeOutMs: 220,
  emphasisMs: 150,
  /** Time without scroll or hover before the scrollbar fades out. */
  idleMs: 900,
} as const;

export interface ScrollbarGeometry {
  /** True when the content is taller than the viewport. */
  scrollable: boolean;
  /** Height of the usable track, after the top and bottom inset. */
  track: number;
  /** Height of the thumb in pixels. */
  thumb: number;
  /** Distance the thumb can travel along the track. */
  travel: number;
  /** Top of the thumb, including the track inset. */
  thumbTop: number;
  /** Largest scroll offset. */
  maxScroll: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/** Work out the thumb size and position from the scroll measurements. */
export function scrollbarGeometry({
  viewport,
  content,
  offset,
  inset = SCROLLBAR.inset,
  minThumb = SCROLLBAR.minThumb,
}: {
  viewport: number;
  content: number;
  offset: number;
  inset?: number;
  minThumb?: number;
}): ScrollbarGeometry {
  const safeViewport = Math.max(0, viewport);
  const safeContent = Math.max(safeViewport, content);
  const track = Math.max(0, safeViewport - inset * 2);
  const maxScroll = Math.max(0, safeContent - safeViewport);
  if (maxScroll <= 1 || track <= 0) {
    return { scrollable: false, track, thumb: 0, travel: 0, thumbTop: inset, maxScroll: 0 };
  }
  const ratio = safeViewport / safeContent;
  const thumb = clamp(track * ratio, Math.min(minThumb, track), track);
  const travel = Math.max(0, track - thumb);
  const progress = clamp(offset / maxScroll, 0, 1);
  return {
    scrollable: true,
    track,
    thumb,
    travel,
    thumbTop: inset + travel * progress,
    maxScroll,
  };
}

/** New scroll offset for a drag of the thumb by `delta` pixels. */
export function scrollOffsetForDrag({
  startOffset,
  delta,
  travel,
  maxScroll,
}: {
  startOffset: number;
  delta: number;
  travel: number;
  maxScroll: number;
}): number {
  const limit = Math.max(0, maxScroll);
  if (travel <= 0 || limit <= 0) return clamp(startOffset, 0, limit);
  return clamp(startOffset + (delta * limit) / travel, 0, limit);
}

/** Thumb width from the hover and drag emphasis values (each 0 to 1). */
export function scrollbarThumbWidth(hover: number, drag: number): number {
  const h = clamp(hover, 0, 1);
  const d = clamp(drag, 0, 1);
  return (
    SCROLLBAR.width +
    (SCROLLBAR.hoverWidth - SCROLLBAR.width) * h +
    (SCROLLBAR.dragWidth - SCROLLBAR.hoverWidth) * d
  );
}
