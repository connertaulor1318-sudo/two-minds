import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import {
  PALETTES,
  type Palette,
  type ResolvedTheme,
  type ThemePreference,
} from '../design/tokens';
import { getSettings, subscribeSettings } from './settings';

interface ThemeValue {
  colors: Palette;
  mode: ResolvedTheme;
  preference: ThemePreference;
}

const ThemeContext = createContext<ThemeValue>({
  colors: PALETTES.dark,
  mode: 'dark',
  preference: 'dark',
});

/** Holds the colours for the current theme. Settings → Appearance changes it. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>(getSettings().theme);

  useEffect(() => subscribeSettings(() => setPreference(getSettings().theme)), []);

  const mode: ResolvedTheme =
    preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const colors = PALETTES[mode];

  const value = useMemo<ThemeValue>(
    () => ({ colors, mode, preference }),
    [colors, mode, preference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useColors(): Palette {
  return useContext(ThemeContext).colors;
}

export function useThemeMode(): ResolvedTheme {
  return useContext(ThemeContext).mode;
}

export function useThemePreference(): ThemePreference {
  return useContext(ThemeContext).preference;
}

/** Build a StyleSheet once per palette. Pass a module-level factory. */
export function useStyles<T>(factory: (colors: Palette) => T): T {
  const colors = useColors();
  return useMemo(() => factory(colors), [factory, colors]);
}
