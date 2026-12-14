import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { hydrateAppState } from '../src/state/hydrate';
import { ThemeProvider, useColors, useThemeMode } from '../src/state/theme';

function RootNavigator() {
  const colors = useColors();
  const mode = useThemeMode();

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="game" options={{ title: 'The table' }} />
        <Stack.Screen name="setup" options={{ title: 'Bot setup' }} />
        <Stack.Screen name="presets" options={{ title: 'Saved bots' }} />
        <Stack.Screen name="chest" options={{ title: 'Personality chest', headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="log" options={{ title: 'Game log' }} />
      </Stack>
    </>
  );
}

/** Wait for the saved data, so the first screen already shows the user's bots. */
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
        <ActivityIndicator color={colors.gold} />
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
