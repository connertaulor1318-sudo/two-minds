import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Result } from './Result';
import { Icon } from './Icons';

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A bottom sheet. Slides up from the bottom of the phone. */
export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  // On a desktop window the sheet is a centred card above the bottom edge.
  const desktop = Platform.OS === 'web' && width >= 700;
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduce ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={styles.sheetRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close sheet" />
        <View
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
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={styles.closeButton}>
              <Icon name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.sheetBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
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
  const reduce = useReducedMotion();
  const back = onRequestClose ?? onClose;
  // Both game dialogs supply hardware back and the same final action row.
  if (visible && onRequestClose && !onClose && title) {
    return <Result reason={title} back={onRequestClose}>{children}</Result>;
  }
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduce ? 'none' : 'fade'}
      onRequestClose={() => back?.()}
    >
      <View style={styles.dialogRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close dialog" />
        <View style={[styles.dialogCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          {title ? <Text style={[styles.dialogTitle, { color: colors.text }]}>{title}</Text> : null}
          {children}
        </View>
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
      borderTopColor: colors.accent,
      borderWidth: 1,
      borderBottomWidth: 0,
      paddingHorizontal: S.xl,
      paddingTop: S.sm,
      paddingBottom: S.xxl,
      maxHeight: '86%',
      gap: S.md,
    },
    sheetCardDesktop: {
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
      borderWidth: 1,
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
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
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
      maxWidth: 420,
      borderRadius: R.xl,
      borderWidth: 1,
      borderTopColor: colors.accent,
      padding: S.xl,
      gap: S.md,
    },
    dialogTitle: { ...TYPE.title },
  });
