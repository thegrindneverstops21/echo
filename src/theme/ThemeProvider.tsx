import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { PALETTES, type Palette, type ThemeName } from "./tokens";
import { readThemePreference, saveThemePreference, type ThemePreference } from "../storage/themePreference";
import { toMessage } from "../shared/errors";

interface ThemeValue {
  name: ThemeName;
  palette: Palette;
  preference: ThemePreference | null;
  error: string | null;
  setTheme: (preference: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void readThemePreference().then(setPreference, (cause) => {
      setError(toMessage(cause));
      setPreference("system");
    });
  }, []);

  const setTheme = async (next: ThemePreference) => {
    setError(null);
    try {
      await saveThemePreference(next);
      setPreference(next);
    } catch (cause) {
      setError(toMessage(cause));
    }
  };
  const name = preference && preference !== "system"
    ? preference
    : scheme === "light" ? "studio" : "midnight";
  return (
    <ThemeContext.Provider value={{ name, palette: PALETTES[name], preference, error, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("ThemeProvider is required.");
  return theme;
}
