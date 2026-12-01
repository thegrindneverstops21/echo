import { useEffect, useState } from "react";
import { getRecordingPermissionsAsync } from "expo-audio";
import { router } from "expo-router";
import { AppState, Linking, ScrollView, StyleSheet } from "react-native";
import { toMessage } from "../shared/errors";
import { AppText } from "../shared/ui/AppText";
import { CompactAction } from "../shared/ui/PrimaryAction";
import { Screen } from "../shared/ui/Screen";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { SPACING } from "../theme/tokens";
import { readCaptureMode, saveCaptureMode, type CaptureMode } from "../storage/captureMode";
import { useTheme } from "../theme/ThemeProvider";
import type { ThemePreference } from "../storage/themePreference";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Follow device" },
  { value: "studio", label: "Studio light" },
  { value: "midnight", label: "Midnight dark" },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const [savingTheme, setSavingTheme] = useState(false);
  const [permission, setPermission] = useState("Checking microphone access…");
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<CaptureMode | null>(null);
  const [savingMode, setSavingMode] = useState(false);
  const [modeError, setModeError] = useState<string | null>(null);

  useEffect(() => {
    void readCaptureMode().then(setMode, (cause) => setModeError(toMessage(cause)));
  }, []);

  const changeMode = async (next: CaptureMode) => {
    setSavingMode(true);
    setModeError(null);
    try {
      await saveCaptureMode(next);
      setMode(next);
    } catch (cause) {
      setModeError(toMessage(cause));
    } finally {
      setSavingMode(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      void getRecordingPermissionsAsync().then(
        (result) => {
          if (!mounted) return;
          setPermission(result.granted ? "Allowed" : "Not allowed");
          setBlocked(!result.granted && !result.canAskAgain);
          setError(null);
        },
        (cause) => {
          if (!mounted) return;
          setPermission("Status unavailable");
          setError(toMessage(cause));
        },
      );
    };
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    refresh();
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <CompactAction label="Back to recordings" onPress={() => router.dismissTo("/")} />
        <AppText variant="display" accessibilityRole="header">Settings</AppText>
        <AppText variant="section" accessibilityRole="header">Appearance</AppText>
        {THEME_OPTIONS.map(({ value, label }) => (
          <CompactAction
            key={value}
            label={theme.preference === value ? label + " (selected)" : label}
            disabled={savingTheme || !theme.preference || theme.preference === value}
            onPress={() => {
              setSavingTheme(true);
              void theme.setTheme(value).finally(() => setSavingTheme(false));
            }}
          />
        ))}
        {theme.error ? <StatusBanner message={theme.error} /> : null}
        <AppText variant="section" accessibilityRole="header">Capture mode</AppText>
        <AppText tone="textMuted">
          {mode ? (mode === "quick" ? "Current mode: Quick" : "Current mode: Prepared") : modeError ? "Capture mode unavailable" : "Loading capture mode…"}
        </AppText>
        <AppText>Quick starts after microphone checks. Prepared waits for you to tap Start recording.</AppText>
        <CompactAction label="Use Quick" disabled={savingMode || mode === "quick" || (!mode && !modeError)} onPress={() => void changeMode("quick")} />
        <CompactAction label="Use Prepared" disabled={savingMode || mode === "prepared" || (!mode && !modeError)} onPress={() => void changeMode("prepared")} />
        {modeError ? <StatusBanner message={modeError} /> : null}
        <AppText variant="section" accessibilityRole="header">Microphone</AppText>
        <AppText tone="textMuted">{permission}</AppText>
        <AppText>Echo asks for microphone access when you start a recording.</AppText>
        {blocked ? (
          <CompactAction
            label="Open system settings"
            onPress={() => void Linking.openSettings().catch((cause) => setError(toMessage(cause)))}
          />
        ) : null}
        {error ? <StatusBanner message={error} /> : null}
        <AppText variant="section" accessibilityRole="header">Privacy and storage</AppText>
        <AppText>Your recordings are stored privately on this device and work offline.</AppText>
        <CompactAction label="Help & feedback" onPress={() => router.push("/help")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.md, paddingVertical: SPACING.lg },
});
