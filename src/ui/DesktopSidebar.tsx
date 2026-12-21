import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { usePathname, useRouter } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { getPausedGames, subscribePaused } from '../state/paused';
import { updateSettings } from '../state/settings';
import { useColors, useStyles, useThemeMode, useThemePreference } from '../state/theme';
import { useAppReducedMotion } from '../state/motion';
import { showToast } from '../state/toast';
import { SIDEBAR_WIDTH } from '../design/layout';
import { desktopSectionForPath, sidebarIndicatorTop, type DesktopSection } from '../design/motion';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Icon, type IconName } from './Icons';

export const DESKTOP_TABS: {
  section: DesktopSection;
  href: string;
  label: string;
  icon: IconName;
  key: string;
}[] = [
  { section: 'table', href: '/', label: 'Table', icon: 'table', key: '1' },
  { section: 'minds', href: '/minds', label: 'Minds', icon: 'minds', key: '2' },
  { section: 'tournaments', href: '/tournaments', label: 'Tourneys', icon: 'trophy', key: '3' },
  { section: 'log', href: '/log', label: 'Log', icon: 'log', key: '4' },
  { section: 'settings', href: '/settings', label: 'Settings', icon: 'settings', key: '5' },
];

const ITEM_HEIGHT = 48;
const ITEM_GAP = 6;
const LOGO = require('../../assets/icon-rounded.png');

interface KeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  defaultPrevented?: boolean;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
  preventDefault: () => void;
}

function isTypingTarget(target: KeyEvent['target']): boolean {
  const tag = target?.tagName?.toLowerCase() ?? '';
  return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);
}

/**
 * The persistent desktop sidebar. It sits beside every screen except onboarding
 * and owns the global tab shortcuts (Ctrl/Cmd + 1..5 and Ctrl/Cmd + ,).
 */
export function DesktopSidebar() {
  const colors = useColors();
  const mode = useThemeMode();
  const preference = useThemePreference();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useAppReducedMotion();
  const [ongoing, setOngoing] = useState(() => getPausedGames().length);
  const [hovered, setHovered] = useState<string | null>(null);
  const section = desktopSectionForPath(pathname);
  const activeIndex = Math.max(0, DESKTOP_TABS.findIndex((item) => item.section === section));
  const indicator = useSharedValue(sidebarIndicatorTop(activeIndex, ITEM_HEIGHT, ITEM_GAP));

  useEffect(
    () =>
      subscribePaused(() => {
        setOngoing(getPausedGames().length);
      }),
    [],
  );

  useEffect(() => {
    const target = sidebarIndicatorTop(activeIndex, ITEM_HEIGHT, ITEM_GAP);
    indicator.value = reduce ? target : withSpring(target, { damping: 20, stiffness: 210, mass: 0.7 });
  }, [activeIndex, indicator, reduce]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const host = globalThis as unknown as {
      addEventListener?: (type: string, fn: (event: KeyEvent) => void) => void;
      removeEventListener?: (type: string, fn: (event: KeyEvent) => void) => void;
    };
    const onKey = (event: KeyEvent) => {
      if (event.defaultPrevented) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === ',') {
        event.preventDefault();
        router.replace('/settings');
        return;
      }
      const item = DESKTOP_TABS.find((entry) => entry.key === event.key);
      if (!item) return;
      event.preventDefault();
      router.replace(item.href as never);
    };
    host.addEventListener?.('keydown', onKey);
    return () => host.removeEventListener?.('keydown', onKey);
  }, [router]);

  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateY: indicator.value }] }));

  const toggleTheme = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    updateSettings({ theme: next });
    showToast(next === 'dark' ? 'Dark theme on' : 'Light theme on', 'info', 1800);
  };

  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <View style={styles.markWrap}>
          <Image source={LOGO} style={styles.mark} accessibilityLabel="Two Minds mark" />
        </View>
        <View style={styles.brandText}>
          <Text style={styles.wordmark}>Two Minds</Text>
          <Text style={styles.brandSub}>Two minds. One board.</Text>
        </View>
      </View>

      <Text style={styles.navLabel}>Play</Text>
      <View style={styles.nav}>
        <Animated.View pointerEvents="none" style={[styles.indicator, { backgroundColor: colors.accent }, indicatorStyle]} />
        {DESKTOP_TABS.map((item) => {
          const on = item.section === section;
          const badge = item.section === 'table' && ongoing > 0 ? ongoing : 0;
          return (
            <Pressable
              key={item.href}
              onPress={() => router.replace(item.href as never)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${item.label}${badge ? `, ${badge} ongoing` : ''}`}
              onHoverIn={() => setHovered(item.href)}
              onHoverOut={() => setHovered((current) => (current === item.href ? null : current))}
              style={({ pressed }) => [
                styles.navItem,
                hovered === item.href && !on && styles.navItemHover,
                on && styles.navItemActive,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Icon name={item.icon} size={19} color={on ? colors.accent : colors.textMuted} />
              <Text style={[styles.navText, on && styles.navTextActive]} numberOfLines={1}>
                {item.label}
              </Text>
              {badge > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badge}</Text>
                </View>
              ) : (
                <View style={[styles.kbd, on && { borderColor: colors.accent }]}>
                  <Text style={styles.kbdText}>Ctrl {item.key}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={toggleTheme}
          onHoverIn={() => setHovered('theme')}
          onHoverOut={() => setHovered((current) => (current === 'theme' ? null : current))}
          accessibilityRole="button"
          accessibilityLabel={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          style={({ pressed }) => [styles.themeButton, hovered === 'theme' && styles.themeButtonHover, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.themeIcon}>
            <Icon name={mode === 'dark' ? 'sun' : 'moon'} size={16} color={colors.accent} />
          </View>
          <View style={styles.themeText}>
            <Text style={styles.themeTitle}>{mode === 'dark' ? 'Dark theme' : 'Light theme'}</Text>
            <Text style={styles.themeSub}>{preference === 'system' ? 'Follows Windows' : 'Click to switch'}</Text>
          </View>
        </Pressable>
        <Text style={styles.version}>Two Minds {Constants.expoConfig?.version ?? '3.6.0'} · Desktop</Text>
        <Text style={styles.hint}>Ctrl + 1–5 switch tabs. Ctrl + , opens Settings.</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    sidebar: {
      width: SIDEBAR_WIDTH,
      backgroundColor: colors.surface,
      borderRightWidth: 1,
      borderRightColor: colors.line,
      paddingHorizontal: S.md,
      paddingTop: S.xl,
      paddingBottom: S.lg,
      gap: S.md,
    },
    brand: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs, paddingBottom: S.sm },
    markWrap: {
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      shadowColor: colors.shadow,
      shadowOpacity: 0.3,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    mark: { width: 40, height: 40, borderRadius: 10 },
    brandText: { flex: 1, gap: 1 },
    wordmark: { ...TYPE.headline, color: colors.text, fontSize: 20, lineHeight: 24, fontWeight: '900', letterSpacing: -0.4 },
    brandSub: { ...TYPE.caption, color: colors.textMuted, fontSize: 10.5 },
    navLabel: {
      ...TYPE.overline,
      color: colors.textFaint,
      paddingHorizontal: S.sm,
      marginTop: S.xs,
      fontSize: 10,
    },
    nav: { gap: ITEM_GAP, position: 'relative' },
    indicator: {
      position: 'absolute',
      left: 0,
      top: 0,
      width: 3,
      height: ITEM_HEIGHT - 16,
      marginTop: 8,
      borderRadius: 2,
    },
    navItem: {
      height: ITEM_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingLeft: S.md + 2,
      paddingRight: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    navItemHover: { backgroundColor: colors.surfaceRaised, borderColor: colors.line },
    navItemActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
    navText: { ...TYPE.bodyStrong, color: colors.textMuted, flex: 1, fontSize: 14 },
    navTextActive: { color: colors.text },
    kbd: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 5,
      paddingHorizontal: 5,
      paddingVertical: 1,
      backgroundColor: colors.bg,
    },
    kbdText: { ...TYPE.caption, color: colors.textFaint, fontSize: 9, fontWeight: '700' },
    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    badgeText: { color: colors.onAccent, fontSize: 11, fontWeight: '800' },
    footer: {
      marginTop: 'auto',
      gap: S.sm,
      paddingTop: S.md,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    themeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      padding: S.sm,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
    },
    themeButtonHover: { borderColor: colors.accent },
    themeIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeText: { flex: 1, gap: 1 },
    themeTitle: { ...TYPE.label, color: colors.text, fontWeight: '700', fontSize: 12 },
    themeSub: { ...TYPE.caption, color: colors.textMuted, fontSize: 10 },
    version: { ...TYPE.caption, color: colors.textMuted, fontSize: 10.5, paddingHorizontal: S.xs },
    hint: { ...TYPE.caption, color: colors.textFaint, fontSize: 10, lineHeight: 14, paddingHorizontal: S.xs },
  });
