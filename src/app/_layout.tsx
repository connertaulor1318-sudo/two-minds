import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentPicker, subscribePicker } from '../state/profilePicker';
import { HelperPicker } from '../components/HelperPicker';
import { Sheet } from '../ui/Overlay';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { hydrateAppState } from '../state/hydrate';
import { ThemeProvider, useColors, useThemeMode } from '../state/theme';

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
  const reduce = useReducedMotion();

  return (
    <>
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
      </Stack>
      <ProfilePicker />
    </>
  );
}

/** Wait for the saved data, so the first screen already shows the player's minds. */
function Boot() {
  const colors = useColors();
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
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return <RootNavigator />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Boot />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
