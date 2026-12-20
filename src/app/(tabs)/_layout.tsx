import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { Slot, Tabs, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPausedGames, subscribePaused } from '../../state/paused';
import { updateSettings } from '../../state/settings';
import { useColors, useStyles, useThemeMode, useThemePreference } from '../../state/theme';
import { useDesktopLayout } from '../../design/layout';
import { R, S, TYPE, type Palette } from '../../design/tokens';
import { Icon, type IconName } from '../../ui/Icons';

const DESKTOP_ITEMS: { href: string; label: string; icon: IconName; key: string; setting?: boolean }[] = [
  { href: '/', label: 'Table', icon: 'table', key: '1' },
  { href: '/minds', label: 'Minds', icon: 'minds', key: '2' },
  { href: '/tournaments', label: 'Tourneys', icon: 'trophy', key: '3' },
  { href: '/log', label: 'Log', icon: 'log', key: '4' },
  { href: '/settings', label: 'Settings', icon: 'settings', key: '5', setting: true },
];

function DesktopShell() {
  const colors = useColors();
  const mode = useThemeMode();
  const preference = useThemePreference();
  const styles = useStyles(makeDesktopStyles);
  const router = useRouter();
  const pathname = usePathname();
  const [ongoing, setOngoing] = useState(() => getPausedGames().length);

  useEffect(
    () =>
      subscribePaused(() => {
        setOngoing(getPausedGames().length);
      }),
    [],
  );

  // Keyboard shortcuts: Ctrl/Cmd + 1..5 for the tabs, Ctrl/Cmd + , for Settings.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    type KeyEvent = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; preventDefault: () => void };
    const host = globalThis as unknown as {
      addEventListener?: (type: string, fn: (event: KeyEvent) => void) => void;
      removeEventListener?: (type: string, fn: (event: KeyEvent) => void) => void;
    };
    const onKey = (event: KeyEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.key === ',') {
        event.preventDefault();
        router.replace('/settings');
        return;
      }
      const item = DESKTOP_ITEMS.find((entry) => entry.key === event.key);
      if (!item) return;
      event.preventDefault();
      router.replace(item.href as never);
    };
    host.addEventListener?.('keydown', onKey);
    return () => host.removeEventListener?.('keydown', onKey);
  }, [router]);

  const active = (href: string): boolean => {
    if (href === '/') return pathname === '/' || pathname === '';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const toggleTheme = () => {
    updateSettings({ theme: mode === 'dark' ? 'light' : 'dark' });
  };

  return (
    <View style={styles.shell}>
      <View style={styles.sidebar}>
        <View style={styles.brand}>
          <Text style={styles.wordmark}>Two Minds</Text>
          <Text style={styles.brandSub}>Two minds. One board.</Text>
        </View>

        <View style={styles.nav}>
          {DESKTOP_ITEMS.map((item) => {
            const on = active(item.href);
            const badge = item.href === '/' && ongoing > 0 ? ongoing : 0;
            return (
              <Pressable
                key={item.href}
                onPress={() => router.replace(item.href as never)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={item.label}
                style={({ pressed }) => [
                  styles.navItem,
                  on && styles.navItemActive,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Icon name={item.icon} size={19} color={on ? colors.accent : colors.textMuted} />
                <Text style={[styles.navLabel, on && styles.navLabelActive]} numberOfLines={1}>
                  {item.label}
                </Text>
                {badge > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                ) : (
                  <Text style={styles.shortcut}>Ctrl {item.key}</Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={toggleTheme}
            accessibilityRole="button"
            accessibilityLabel={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            style={({ pressed }) => [styles.themeButton, pressed && { opacity: 0.8 }]}
          >
            <Icon name="system" size={16} color={colors.textMuted} />
            <Text style={styles.themeLabel}>{preference === 'system' ? 'System theme' : mode === 'dark' ? 'Dark theme' : 'Light theme'}</Text>
          </Pressable>
          <Text style={styles.version}>Two Minds {Constants.expoConfig?.version ?? '3.5.0'} · Desktop</Text>
          <Text style={styles.footerHint}>Ctrl + 1–5 switch tabs. Ctrl + , opens Settings.</Text>
        </View>
      </View>

      <View style={styles.main}>
        <Slot />
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const wide = useDesktopLayout();
  if (wide) return <DesktopShell />;
  return <MobileTabs />;
}

function MobileTabs() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [ongoing, setOngoing] = useState(() => getPausedGames().length);

  useEffect(
    () =>
      subscribePaused(() => {
        setOngoing(getPausedGames().length);
      }),
    [],
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 6 + insets.bottom,
        },
        tabBarIconStyle: { height: 24 },
        tabBarLabelStyle: { fontSize: 10, lineHeight: 13, fontWeight: '600', marginTop: 2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Table',
          tabBarBadge: ongoing > 0 ? ongoing : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.onAccent, fontSize: 10 },
          tabBarIcon: ({ color, size }) => <Icon name="table" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="minds"
        options={{
          title: 'Minds',
          tabBarIcon: ({ color, size }) => <Icon name="minds" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="tournaments"
        options={{
          title: 'Tourneys',
          tabBarIcon: ({ color, size }) => <Icon name="trophy" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: 'Log',
          tabBarIcon: ({ color, size }) => <Icon name="log" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Icon name="settings" color={String(color)} size={size} />,
        }}
      />
    </Tabs>
  );
}

const makeDesktopStyles = (colors: Palette) =>
  StyleSheet.create({
    shell: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
    sidebar: {
      width: 236,
      backgroundColor: colors.surface,
      borderRightWidth: 1,
      borderRightColor: colors.line,
      paddingHorizontal: S.md,
      paddingTop: S.xxl,
      paddingBottom: S.lg,
      gap: S.xl,
    },
    brand: { gap: 4, paddingHorizontal: S.sm },
    wordmark: { ...TYPE.title, color: colors.text, fontSize: 26, lineHeight: 32 },
    brandSub: { ...TYPE.caption, color: colors.textMuted, fontSize: 12 },
    nav: { flex: 1, gap: 6 },
    navItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      minHeight: 46,
      paddingHorizontal: S.md,
      borderRadius: R.md,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    navItemActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
    navLabel: { ...TYPE.bodyStrong, color: colors.textMuted, flex: 1, fontSize: 14 },
    navLabelActive: { color: colors.text },
    shortcut: { ...TYPE.caption, color: colors.textFaint, fontSize: 10 },
    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    badgeText: { color: colors.onAccent, fontSize: 11, fontWeight: '700' },
    footer: {
      gap: S.sm,
      paddingTop: S.md,
      borderTopWidth: 1,
      borderTopColor: colors.line,
      paddingHorizontal: S.sm,
    },
    themeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      alignSelf: 'flex-start',
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      borderRadius: R.pill,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
    },
    themeLabel: { ...TYPE.caption, color: colors.text, fontWeight: '700' },
    version: { ...TYPE.caption, color: colors.textMuted, fontSize: 11 },
    footerHint: { ...TYPE.caption, color: colors.textFaint, fontSize: 10, lineHeight: 14 },
    main: { flex: 1, backgroundColor: colors.bg },
  });
