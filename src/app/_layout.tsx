import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentPicker, subscribePicker } from '../state/profilePicker';
import { HelperPicker } from '../components/HelperPicker';
import { Sheet } from '../ui/Overlay';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { hydrateAppState } from '../state/hydrate';
import { ThemeProvider, useColors, useThemeMode } from '../state/theme';
import { useAppReducedMotion } from '../state/motion';
import { useDesktopLayout } from '../design/layout';
import { DesktopSidebar } from '../ui/DesktopSidebar';
import { ToastHost } from '../ui/Toast';
import { installWebScrollbarStyles } from '../ui/webScrollbarStyles';
import { useStyles } from '../state/theme';
import { S, TYPE, type Palette } from '../design/tokens';

const LOGO = require('../../assets/icon.jpg');

function ProfilePicker() {
  const request = useSyncExternalStore(subscribePicker, currentPicker, () => null);
  if (!request) return null;
  return (
    <Sheet visible title="Regenerate with AI" onClose={() => request.finish(null)}>
      <HelperPicker action="regenerate" onRun={request.finish} />
    </Sheet>
  );
}

function RootNavigator() {
  const colors = useColors();
  const mode = useThemeMode();
  const reduce = useAppReducedMotion();
  const wide = useDesktopLayout();
  const pathname = usePathname();
  const styles = useStyles(makeStyles);
  const sidebar = wide && pathname !== '/onboarding';

  return (
    <View style={styles.root}>
      {sidebar ? <DesktopSidebar /> : null}
      <View style={styles.content}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: reduce ? 'none' : 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="onboarding"
            options={{ animation: reduce ? 'none' : 'fade', gestureEnabled: false }}
          />
          <Stack.Screen name="game" />
          <Stack.Screen name="editor" />
          <Stack.Screen name="chest" />
          <Stack.Screen name="mind" />
          <Stack.Screen name="profile-edit" />
          <Stack.Screen name="tournament" />
          <Stack.Screen name="persona-game" />
          <Stack.Screen name="versus" />
        </Stack>
        <ProfilePicker />
      </View>
      <ToastHost />
    </View>
  );
}

/** Wait for the saved data, so the first screen already shows the player's minds. */
function Boot() {
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void hydrateAppState().finally(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!ready) {
    return (
      <View style={[styles.boot, { backgroundColor: colors.bg }]}>
        <Animated.View entering={FadeIn.duration(260)} style={styles.bootInner}>
          <Image source={LOGO} style={styles.bootMark} accessibilityLabel="Two Minds" />
          <Text style={[styles.bootTitle, { color: colors.text }]}>Two Minds</Text>
          <Text style={[styles.bootSub, { color: colors.textMuted }]}>Two minds. One board.</Text>
          <ActivityIndicator color={colors.accent} style={styles.bootSpinner} />
        </Animated.View>
      </View>
    );
  }

  return <RootNavigator />;
}

export default function RootLayout() {
  // Web and Electron: hide every native scrollbar. Each ScrollArea draws its own.
  installWebScrollbarStyles();
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Boot />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const makeStyles = (colors: Palette) =>
  ({
    root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
    content: { flex: 1, minWidth: 0, backgroundColor: colors.bg },
    boot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    bootInner: { alignItems: 'center', gap: S.sm },
    bootMark: { width: 92, height: 92, borderRadius: 24 },
    bootTitle: { ...TYPE.title, marginTop: S.sm },
    bootSub: { ...TYPE.body, color: colors.textMuted },
    bootSpinner: { marginTop: S.md },
  }) as const;
