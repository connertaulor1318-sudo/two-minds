import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PALETTES, type Palette, type ThemeMode } from '../theme';
import { getSettings, subscribeSettings } from './settings';

const ColorsContext = createContext<Palette>(PALETTES.dark);
const ModeContext = createContext<ThemeMode>('dark');

/** Holds the colours for the current theme. Settings → Appearance changes it. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(getSettings().theme);

  useEffect(
    () => subscribeSettings(() => setMode(getSettings().theme)),
    [],
  );

  const colors = PALETTES[mode] ?? PALETTES.dark;

  return (
    <ModeContext.Provider value={mode}>
      <ColorsContext.Provider value={colors}>{children}</ColorsContext.Provider>
    </ModeContext.Provider>
  );
}

export function useColors(): Palette {
  return useContext(ColorsContext);
}

export function useThemeMode(): ThemeMode {
  return useContext(ModeContext);
}

/** Build a StyleSheet once per palette. Pass a module-level factory. */
export function useStyles<T>(factory: (colors: Palette) => T): T {
  const colors = useColors();
  return useMemo(() => factory(colors), [factory, colors]);
}
