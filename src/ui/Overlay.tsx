import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type View as ViewType } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useColors, useStyles } from '../state/theme';
import { useAppReducedMotion } from '../state/motion';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Result } from './Result';
import { IconButton } from './Button';
import { focusableSelector, nextFocusIndex, shouldCloseOnEscape } from './dialogA11y';
import { ScrollArea } from './Scrollbar';
import { SCROLLBAR } from './scrollbarCore';

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

interface ModalKeyEvent {
  key: string;
  shiftKey?: boolean;
  preventDefault?: () => void;
}

interface WebHost {
  addEventListener?: (type: string, fn: (event: ModalKeyEvent) => void) => void;
  removeEventListener?: (type: string, fn: (event: ModalKeyEvent) => void) => void;
  document?: {
    activeElement?: { focus?: () => void } | null;
    querySelectorAll?: (selector: string) => ArrayLike<{ focus?: () => void }>;
  };
}

/** Escape closes the dialog and Tab stays inside it. Focus returns when it closes. */
export function useModalKeys(visible: boolean, onClose: (() => void) | undefined, cardRef: RefObject<ViewType | null>) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const host = globalThis as unknown as WebHost;
    const previous = host.document?.activeElement ?? null;
    const onKey = (event: ModalKeyEvent) => {
      if (shouldCloseOnEscape(event.key)) {
        if (!closeRef.current) return;
        event.preventDefault?.();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const node = cardRef.current as unknown as { querySelectorAll?: (selector: string) => ArrayLike<{ focus?: () => void }> } | null;
      const nodes = node?.querySelectorAll?.(focusableSelector());
      const count = nodes?.length ?? 0;
      if (!nodes || count === 0) return;
      const list = Array.from(nodes);
      const active = host.document?.activeElement;
      const current = list.findIndex((item) => item === active);
      const next = nextFocusIndex(current, count, Boolean(event.shiftKey));
      if (next >= 0) {
        event.preventDefault?.();
        list[next]?.focus?.();
      }
    };
    host.addEventListener?.('keydown', onKey);
    return () => {
      host.removeEventListener?.('keydown', onKey);
      previous?.focus?.();
    };
  }, [visible, cardRef]);
}

/** A bottom sheet on phones and a centred dialog card on desktop. */
export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const reduce = useAppReducedMotion();
  const { width } = useWindowDimensions();
  const cardRef = useRef<ViewType | null>(null);
  // On a desktop window the sheet is a centred card above the bottom edge.
  const desktop = width >= 700;
  useModalKeys(visible, onClose, cardRef);
  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' || reduce ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={styles.sheetRoot}>
        <Animated.View entering={reduce ? undefined : FadeIn.duration(160)} exiting={reduce ? undefined : FadeOut.duration(120)} style={StyleSheet.absoluteFill}>
          <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close sheet" />
        </Animated.View>
        <Animated.View
          ref={cardRef as never}
          entering={reduce ? undefined : desktop ? ZoomIn.duration(190) : FadeInDown.duration(220)}
          style={[
            styles.sheetCard,
            desktop && styles.sheetCardDesktop,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.lineStrong }]} />
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
            <IconButton icon="close" label="Close" onPress={onClose} variant="ghost" size={34} />
          </View>
          <ScrollArea
            gutter={SCROLLBAR.gutter}
            contentContainerStyle={styles.sheetBody}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollArea>
        </Animated.View>
      </View>
    </Modal>
  );
}

interface DialogProps {
  visible: boolean;
  title?: string;
  children: ReactNode;
  /** Tapping the dimmed area. Leave out for dialogs that must be answered. */
  onClose?: () => void;
  /** Android hardware back. Falls back to onClose. */
  onRequestClose?: () => void;
}

/** A centred dialog that fades in over the screen. */
export function Dialog({ visible, title, children, onClose, onRequestClose }: DialogProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const reduce = useAppReducedMotion();
  const cardRef = useRef<ViewType | null>(null);
  const back = onRequestClose ?? onClose;
  useModalKeys(visible, back, cardRef);
  // Both game dialogs supply hardware back and the same final action row.
  if (visible && onRequestClose && !onClose && title) {
    return <Result reason={title} back={onRequestClose}>{children}</Result>;
  }
  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' || reduce ? 'none' : 'fade'}
      onRequestClose={() => back?.()}
    >
      <View style={styles.dialogRoot}>
        <Animated.View entering={reduce ? undefined : FadeIn.duration(160)} exiting={reduce ? undefined : FadeOut.duration(120)} style={StyleSheet.absoluteFill}>
          <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close dialog" />
        </Animated.View>
        <Animated.View
          ref={cardRef as never}
          entering={reduce ? undefined : ZoomIn.duration(190)}
          style={[styles.dialogCard, { backgroundColor: colors.surface, borderColor: colors.line }]}
        >
          {title ? <Text style={[styles.dialogTitle, { color: colors.text }]}>{title}</Text> : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    sheetRoot: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: colors.overlay,
    },
    sheetCard: {
      borderTopLeftRadius: R.xl,
      borderTopRightRadius: R.xl,
      borderTopWidth: 2,
      borderTopColor: colors.accent,
      borderWidth: 1,
      borderBottomWidth: 0,
      paddingHorizontal: S.xl,
      paddingTop: S.sm,
      paddingBottom: S.xxl,
      maxHeight: '86%',
      gap: S.md,
      shadowColor: colors.shadow,
      shadowOpacity: 0.35,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: 14 },
      elevation: 12,
    },
    sheetCardDesktop: {
      width: '100%',
      maxWidth: 580,
      alignSelf: 'center',
      borderWidth: 1,
      borderTopWidth: 2,
      borderTopColor: colors.accent,
      borderColor: colors.line,
      borderRadius: R.xl,
      marginBottom: S.xxl,
      paddingBottom: S.xl,
    },
    grabber: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
    },
    sheetHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: S.md,
    },
    sheetTitle: { ...TYPE.headline, flex: 1 },
    sheetBody: { gap: S.md, paddingBottom: S.md },
    dialogRoot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: S.xl,
      backgroundColor: colors.overlay,
    },
    dialogCard: {
      width: '100%',
      maxWidth: 460,
      borderRadius: R.xl,
      borderWidth: 1,
      borderTopWidth: 2,
      borderTopColor: colors.accent,
      padding: S.xl,
      gap: S.md,
      shadowColor: colors.shadow,
      shadowOpacity: 0.4,
      shadowRadius: 34,
      shadowOffset: { width: 0, height: 16 },
      elevation: 14,
    },
    dialogTitle: { ...TYPE.title },
  });
