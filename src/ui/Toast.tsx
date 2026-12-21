import { useSyncExternalStore } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useColors, useStyles } from '../state/theme';
import { dismissToast, getToast, subscribeToast } from '../state/toast';
import { useAppReducedMotion } from '../state/motion';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Icon, type IconName } from './Icons';

/** Shows the current toast at the top of the screen. */
export function ToastHost() {
  const toast = useSyncExternalStore(subscribeToast, getToast, () => null);
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const reduce = useAppReducedMotion();
  const { width } = useWindowDimensions();
  if (!toast) return null;
  const desktop = Platform.OS === 'web' && width >= 700;
  const tone = toast.tone === 'success' ? colors.success : toast.tone === 'danger' ? colors.danger : colors.accent;
  const icon: IconName = toast.tone === 'success' ? 'check' : toast.tone === 'danger' ? 'warning' : 'spark';
  return (
    <View pointerEvents="box-none" style={[styles.layer, desktop ? styles.layerDesktop : styles.layerMobile]}>
      <Animated.View
        key={toast.id}
        entering={reduce ? undefined : FadeInUp.duration(220)}
        exiting={reduce ? undefined : FadeOutUp.duration(160)}
        style={[styles.toast, { borderColor: colors.lineStrong, backgroundColor: colors.surfaceRaised }]}
        accessibilityRole="alert"
      >
        <View style={[styles.iconWrap, { backgroundColor: `${tone}22` }]}>
          <Icon name={icon} size={16} color={tone} />
        </View>
        <Text style={styles.message} numberOfLines={3}>
          {toast.message}
        </Text>
        <Pressable
          onPress={dismissToast}
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          hitSlop={8}
          style={({ pressed }) => [styles.close, pressed && { opacity: 0.65 }]}
        >
          <Icon name="close" size={14} color={colors.textMuted} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    layer: { position: 'absolute', zIndex: 200, pointerEvents: 'box-none' },
    layerDesktop: { top: S.lg, right: S.lg, left: S.lg, alignItems: 'flex-end' },
    layerMobile: { top: 44, left: S.md, right: S.md, alignItems: 'center' },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      maxWidth: 430,
      paddingVertical: S.sm,
      paddingLeft: S.sm,
      paddingRight: S.xs,
      borderRadius: R.md,
      borderWidth: 1,
      shadowColor: colors.shadow,
      shadowOpacity: 0.35,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },
    iconWrap: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    message: { ...TYPE.label, color: colors.text, flex: 1, fontWeight: '600' },
    close: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  });
