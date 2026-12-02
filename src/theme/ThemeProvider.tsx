import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { PALETTES, type Palette, type ThemeName } from "./tokens";
import { readThemePreference, saveThemePreference, type ThemePreference } from "../storage/themePreference";
import { toMessage } from "../shared/errors";
import { DEFAULT_APPEARANCE, ECHO_ACCENTS, readEchoAppearance, saveEchoAppearance, type EchoAppearance } from "../storage/echoAppearance";

interface ThemeValue {
  name: ThemeName;
  palette: Palette;
  preference: ThemePreference | null;
  error: string | null;
  setTheme: (preference: ThemePreference) => Promise<void>;
  appearance: EchoAppearance;
  echoForm: EchoAppearance["form"];
  echoAccent: string;
  setAppearance: (appearance: EchoAppearance) => Promise<void>;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appearance, applyAppearance] = useState(DEFAULT_APPEARANCE);
  useEffect(() => {
    void readEchoAppearance().then(applyAppearance, (cause) => setError(toMessage(cause)));
    void readThemePreference().then(setPreference, (cause) => {
      setError(toMessage(cause));
      setPreference("system");
    });
  }, []);

  const setAppearance = async (next: EchoAppearance) => {
    setError(null);
    try {
      await saveEchoAppearance(next);
      applyAppearance(next);
    } catch (cause) {
      setError(toMessage(cause));
    }
  };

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
    <ThemeContext.Provider value={{ name, palette: PALETTES[name], preference, error, setTheme,
      appearance, echoForm: appearance.form, echoAccent: ECHO_ACCENTS[appearance.accent][name], setAppearance }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("ThemeProvider is required.");
  return theme;
}
