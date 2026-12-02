import { useEffect, useState } from "react";
import { getRecordingPermissionsAsync } from "expo-audio";
import { router } from "expo-router";
import { AppState, Linking, ScrollView, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { toMessage } from "../shared/errors";
import { AppText } from "../shared/ui/AppText";
import { IconAction } from "../shared/ui/IconAction";
import { PreferenceRow } from "../shared/ui/PreferenceRow";
import { Screen } from "../shared/ui/Screen";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { SPACING } from "../theme/tokens";
import { readCaptureMode, saveCaptureMode, type CaptureMode } from "../storage/captureMode";

export default function SettingsScreen() {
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
        <View style={styles.header}>
          <IconAction icon="back" label="Back to archive" onPress={() => router.dismissTo("/")} />
          <AppText variant="section" accessibilityRole="header">Settings</AppText>
        </View>
        <AppText variant="section" accessibilityRole="header">Recording</AppText>
        <PreferenceRow title="Quick" detail="Start after checking microphone access." selected={mode === "quick"}
          disabled={savingMode || (!mode && !modeError)} onPress={() => void changeMode("quick")} />
        <PreferenceRow title="Prepared" detail="Open the recorder and wait for you to start." selected={mode === "prepared"}
          disabled={savingMode || (!mode && !modeError)} onPress={() => void changeMode("prepared")} />
        {modeError ? <StatusBanner message={modeError} /> : null}
        <AppText variant="section" accessibilityRole="header">Privacy and storage</AppText>
        <AppText>Microphone access</AppText>
        <AppText variant="meta" tone="textMuted">{permission}</AppText>
        {blocked ? (
          <PreferenceRow
            title="Open system settings"
            onPress={() => void Linking.openSettings().catch((cause) => setError(toMessage(cause)))}
          />
        ) : null}
        {error ? <StatusBanner message={error} /> : null}
        <AppText>Your recordings are stored privately on this device and work offline.</AppText>
        <AppText variant="section" accessibilityRole="header">Support</AppText>
        <PreferenceRow title="Help & feedback" onPress={() => router.push("/help")} />
        {Constants.expoConfig?.version ? <AppText variant="meta" tone="textMuted">Echo {Constants.expoConfig.version}</AppText> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.md, paddingVertical: SPACING.lg },
  header: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
});
