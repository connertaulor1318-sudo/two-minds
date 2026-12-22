import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type View as ViewType,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { R } from '../design/tokens';
import { useColors } from '../state/theme';
import { useAppReducedMotion } from '../state/motion';
import { SCROLLBAR, scrollOffsetForDrag, scrollbarGeometry } from './scrollbar';

export interface ScrollMetrics {
  /** Current scroll offset, in pixels. */
  offset: number;
  /** Full height of the scrollable content. */
  content: number;
  /** Visible height of the scroll area. */
  viewport: number;
}

export interface ScrollbarController {
  /** Put this ref on the element that wraps the scroll area (hover detection). */
  containerRef: RefObject<ViewType | null>;
  /** The slim custom scrollbar. Render it inside a relative-positioned parent. */
  overlay: ReactNode;
  handleLayout: (event: LayoutChangeEvent) => void;
  handleContentSize: (width: number, height: number) => void;
  handleScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Feed measurements from a text area or other scroll source. */
  reportMetrics: (metrics: ScrollMetrics) => void;
}

interface DragState {
  startOffset: number;
  travel: number;
  maxScroll: number;
}

/**
 * Shared engine for the custom scrollbar. It keeps scroll measurements in
 * shared values, so fast scrolling does not re-render the screen. The thumb
 * fades in on scroll or hover, grows a little on hover and drag, and can be
 * dragged with the mouse or a finger.
 *
 * `enabled` is false for scroll areas that must not draw a bar.
 */
export function useScrollbar(
  onScrollTo: (offset: number) => void,
  enabled = true,
): ScrollbarController {
  const colors = useColors();
  const reduce = useAppReducedMotion();
  const reduceRef = useRef(reduce);
  const scrollToRef = useRef(onScrollTo);
  useEffect(() => {
    reduceRef.current = reduce;
    scrollToRef.current = onScrollTo;
  }, [onScrollTo, reduce]);

  const containerRef = useRef<ViewType | null>(null);
  const viewportH = useSharedValue(0);
  const contentH = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const presence = useSharedValue(0);
  const hoverEmphasis = useSharedValue(0);
  const dragEmphasis = useSharedValue(0);

  const [interactive, setInteractive] = useState(false);
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const hoverRef = useRef(false);
  const shownRef = useRef(false);
  const lastOffsetRef = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragState = useRef<DragState | null>(null);

  const animate = useCallback((value: SharedValue<number>, target: number, duration: number) => {
    value.value = withTiming(target, { duration: reduceRef.current ? 0 : duration });
  }, []);

  const clearIdle = useCallback(() => {
    if (idleTimer.current) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
  }, []);

  const show = useCallback(() => {
    if (!enabled) return;
    if (!shownRef.current) {
      shownRef.current = true;
      setInteractive(true);
      animate(presence, 1, SCROLLBAR.fadeInMs);
    }
  }, [animate, enabled, presence]);

  const hide = useCallback(() => {
    clearIdle();
    if (hoverRef.current || draggingRef.current) return;
    if (!shownRef.current) return;
    shownRef.current = false;
    setInteractive(false);
    animate(presence, 0, SCROLLBAR.fadeOutMs);
  }, [animate, clearIdle, presence]);

  const scheduleHide = useCallback(
    (delay: number = SCROLLBAR.idleMs) => {
      clearIdle();
      idleTimer.current = setTimeout(() => {
        idleTimer.current = null;
        if (hoverRef.current || draggingRef.current) return;
        if (!shownRef.current) return;
        shownRef.current = false;
        setInteractive(false);
        animate(presence, 0, SCROLLBAR.fadeOutMs);
      }, delay);
    },
    [animate, clearIdle, presence],
  );

  const showRef = useRef(show);
  const scheduleHideRef = useRef(scheduleHide);
  useEffect(() => {
    showRef.current = show;
    scheduleHideRef.current = scheduleHide;
  }, [scheduleHide, show]);

  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = null;
    },
    [],
  );

  // Hover on web shows the bar and widens the thumb.
  useEffect(() => {
    if (!enabled || Platform.OS !== 'web') return;
    const node = containerRef.current as unknown as {
      addEventListener?: (type: string, fn: () => void) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
    } | null;
    if (!node || typeof node.addEventListener !== 'function') return;
    const enter = () => {
      hoverRef.current = true;
      showRef.current();
      animate(hoverEmphasis, 1, SCROLLBAR.emphasisMs);
    };
    const leave = () => {
      hoverRef.current = false;
      animate(hoverEmphasis, 0, SCROLLBAR.emphasisMs);
      if (!draggingRef.current) hide();
    };
    node.addEventListener('mouseenter', enter);
    node.addEventListener('mouseleave', leave);
    return () => {
      node.removeEventListener?.('mouseenter', enter);
      node.removeEventListener?.('mouseleave', leave);
    };
  }, [animate, enabled, hide, hoverEmphasis]);

  const reportMetrics = useCallback(
    (metrics: ScrollMetrics) => {
      const viewport = Math.max(0, metrics.viewport);
      const content = Math.max(0, metrics.content);
      const offset = Math.max(0, metrics.offset);
      viewportH.value = viewport;
      contentH.value = content;
      scrollY.value = offset;
      const moved = Math.abs(offset - lastOffsetRef.current) > 0.5;
      lastOffsetRef.current = offset;
      if (!enabled) return;
      if (content > viewport + 1 && moved) {
        show();
        scheduleHide();
      }
    },
    [contentH, enabled, scheduleHide, scrollY, show, viewportH],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewportH.value = event.nativeEvent.layout.height;
    },
    [viewportH],
  );

  const handleContentSize = useCallback(
    (_width: number, height: number) => {
      contentH.value = height;
    },
    [contentH],
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const native = event.nativeEvent;
      reportMetrics({
        offset: native.contentOffset.y,
        content: native.contentSize.height,
        viewport: native.layoutMeasurement.height,
      });
    },
    [reportMetrics],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const geo = scrollbarGeometry({
          viewport: viewportH.value,
          content: contentH.value,
          offset: scrollY.value,
        });
        if (!geo.scrollable) return;
        dragState.current = {
          startOffset: scrollY.value,
          travel: geo.travel,
          maxScroll: geo.maxScroll,
        };
        draggingRef.current = true;
        setDragging(true);
        if (idleTimer.current) {
          clearTimeout(idleTimer.current);
          idleTimer.current = null;
        }
        showRef.current();
        dragEmphasis.value = withTiming(1, {
          duration: reduceRef.current ? 0 : SCROLLBAR.emphasisMs,
        });
      },
      onPanResponderMove: (_event, gesture) => {
        const start = dragState.current;
        if (!start || !draggingRef.current) return;
        const next = scrollOffsetForDrag({
          startOffset: start.startOffset,
          delta: gesture.dy,
          travel: start.travel,
          maxScroll: start.maxScroll,
        });
        scrollY.value = next;
        scrollToRef.current(next);
      },
      onPanResponderRelease: () => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        dragState.current = null;
        setDragging(false);
        dragEmphasis.value = withTiming(0, {
          duration: reduceRef.current ? 0 : SCROLLBAR.emphasisMs,
        });
        if (!hoverRef.current) scheduleHideRef.current(SCROLLBAR.idleMs);
      },
      onPanResponderTerminate: () => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        dragState.current = null;
        setDragging(false);
        dragEmphasis.value = withTiming(0, {
          duration: reduceRef.current ? 0 : SCROLLBAR.emphasisMs,
        });
        if (!hoverRef.current) scheduleHideRef.current(SCROLLBAR.idleMs);
      },
      }),
    [contentH, dragEmphasis, scrollY, viewportH],
  );

  const shellStyle = useAnimatedStyle(() => {
    const scrollable = contentH.value > viewportH.value + 1;
    return { opacity: scrollable ? presence.value : 0 };
  });

  const thumbStyle = useAnimatedStyle(() => {
    const viewport = Math.max(0, viewportH.value);
    const content = Math.max(viewport, contentH.value);
    const track = Math.max(0, viewport - SCROLLBAR.inset * 2);
    const maxScroll = Math.max(0, content - viewport);
    if (maxScroll <= 1 || track <= 0) {
      return {
        height: 0,
        width: SCROLLBAR.width,
        transform: [{ translateY: SCROLLBAR.inset }],
      };
    }
    const minThumb = Math.min(SCROLLBAR.minThumb, track);
    const height = Math.min(track, Math.max(minThumb, track * (viewport / content)));
    const travel = Math.max(0, track - height);
    const progress = Math.min(1, Math.max(0, scrollY.value / maxScroll));
    const width =
      SCROLLBAR.width +
      (SCROLLBAR.hoverWidth - SCROLLBAR.width) * hoverEmphasis.value +
      (SCROLLBAR.dragWidth - SCROLLBAR.hoverWidth) * dragEmphasis.value;
    return {
      height,
      width,
      transform: [{ translateY: SCROLLBAR.inset + progress * travel }],
    };
  });

  const hoverStyle = useAnimatedStyle(() => ({ opacity: hoverEmphasis.value }));
  const dragStyle = useAnimatedStyle(() => ({ opacity: dragEmphasis.value }));

  const overlay = enabled ? (
    <Animated.View testID="scrollbar-track" pointerEvents="box-none" style={[styles.track, shellStyle]}>
      <View
        pointerEvents="none"
        style={[styles.rail, { backgroundColor: colors.scrollbarTrack }]}
      />
      <Animated.View
        testID="scrollbar-thumb"
        {...panResponder.panHandlers}
        pointerEvents={interactive ? 'auto' : 'none'}
        style={[
          styles.thumb,
          thumbStyle,
          Platform.OS === 'web'
            ? ({ cursor: dragging ? 'grabbing' : 'grab' } as unknown as ViewStyle)
            : null,
        ]}
      >
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.fill, { backgroundColor: colors.scrollbarThumb }]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.fill,
            { backgroundColor: colors.scrollbarThumbHover },
            hoverStyle,
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.fill,
            { backgroundColor: colors.scrollbarThumbActive },
            dragStyle,
          ]}
        />
      </Animated.View>
    </Animated.View>
  ) : null;

  return {
    containerRef,
    overlay,
    handleLayout,
    handleContentSize,
    handleScroll,
    reportMetrics,
  };
}

export interface ScrollAreaProps extends ScrollViewProps {
  /** Right padding so content with no padding of its own clears the bar. */
  gutter?: number;
  children?: ReactNode;
}

/**
 * A ScrollView with the native scrollbar hidden and the custom overlay bar on
 * its right edge. All props, refs and scroll callbacks pass through.
 */
export const ScrollArea = forwardRef<ScrollViewInstance, ScrollAreaProps>(function ScrollArea(
  { gutter = 0, contentContainerStyle, style, onLayout, onContentSizeChange, onScroll, scrollEventThrottle, children, ...rest },
  forwardedRef,
) {
  const innerRef = useRef<ScrollViewInstance | null>(null);
  const setRef = useCallback(
    (node: ScrollViewInstance | null) => {
      innerRef.current = node;
      if (typeof forwardedRef === 'function') forwardedRef(node);
      else if (forwardedRef) {
        (forwardedRef as { current: ScrollViewInstance | null }).current = node;
      }
    },
    [forwardedRef],
  );

  const scrollbar = useScrollbar((offset) => {
    innerRef.current?.scrollTo({ y: offset, animated: false });
  });

  return (
    <View ref={scrollbar.containerRef as never} style={[styles.outer, style]}>
      <ScrollView
        {...rest}
        ref={setRef}
        style={styles.inner}
        contentContainerStyle={
          gutter ? [{ paddingRight: gutter }, contentContainerStyle] : contentContainerStyle
        }
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={scrollEventThrottle ?? 16}
        onLayout={(event) => {
          scrollbar.handleLayout(event);
          onLayout?.(event);
        }}
        onContentSizeChange={(width, height) => {
          scrollbar.handleContentSize(width, height);
          onContentSizeChange?.(width, height);
        }}
        onScroll={(event) => {
          scrollbar.handleScroll(event);
          onScroll?.(event);
        }}
      >
        {children}
      </ScrollView>
      {scrollbar.overlay}
    </View>
  );
});

const styles = StyleSheet.create({
  outer: { flexGrow: 1, flexShrink: 1, position: 'relative' },
  inner: { flexGrow: 1, flexShrink: 1 },
  track: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: SCROLLBAR.hitWidth,
    zIndex: 20,
    elevation: 20,
  },
  rail: {
    position: 'absolute',
    top: SCROLLBAR.inset,
    bottom: SCROLLBAR.inset,
    right: SCROLLBAR.edge,
    width: SCROLLBAR.width,
    borderRadius: R.pill,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    right: SCROLLBAR.edge,
    borderRadius: R.pill,
    overflow: 'hidden',
  },
  fill: { borderRadius: R.pill },
});
