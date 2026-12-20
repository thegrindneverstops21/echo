import { useState } from "react";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { EchoRings } from "../features/recorder/EchoRings";
import { AppText } from "../shared/ui/AppText";
import { Icon, IconAction } from "../shared/ui/IconAction";
import { PreferenceRow } from "../shared/ui/PreferenceRow";
import { Screen } from "../shared/ui/Screen";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { ECHO_ACCENTS, ECHO_FORMS, type EchoAccent } from "../storage/echoAppearance";
import { useTheme } from "../theme/ThemeProvider";
import { PALETTES, SPACING } from "../theme/tokens";

const DEMO_PEAKS = [0.15, 0.48, 0.82, 0.35, 0.91, 0.59, 0.17, 0.66, 0.42];
const ACCENTS = Object.keys(ECHO_ACCENTS) as EchoAccent[];

export default function StudioScreen() {
  const theme = useTheme();
  const [saving, setSaving] = useState(false);
  const run = (change: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    void change().finally(() => setSaving(false));
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconAction icon="back" label="Back to archive" onPress={() => router.dismissTo("/")} />
          <AppText variant="section" accessibilityRole="header">Echo Studio</AppText>
        </View>
        <View style={[styles.preview, { backgroundColor: theme.palette.surface }]}>
          <View style={styles.art}><EchoRings peaks={DEMO_PEAKS} /></View>
          <AppText variant="meta" tone="textMuted">Preview · Demonstration audio levels</AppText>
        </View>
        {theme.error ? <StatusBanner message={theme.error} /> : null}
        <AppText variant="section" accessibilityRole="header">Echo form</AppText>
        <View style={styles.options}>
          {ECHO_FORMS.map((form) => {
            const selected = theme.appearance.form === form;
            return (
              <Pressable key={form} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }}
                disabled={saving} onPress={() => run(() => theme.setAppearance({ ...theme.appearance, form }))}
                style={[styles.choice, { borderColor: selected ? theme.palette.text : theme.palette.border }]}>
                <AppText variant="meta">{form}</AppText>
                {selected ? <Icon name="check" color={theme.palette.text} size={16} /> : null}
              </Pressable>
            );
          })}
        </View>
        <AppText variant="section" accessibilityRole="header">Artwork accent</AppText>
        <View style={styles.options}>
          {ACCENTS.map((accent) => {
            const selected = theme.appearance.accent === accent;
            return (
              <Pressable key={accent} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }}
                disabled={saving} onPress={() => run(() => theme.setAppearance({ ...theme.appearance, accent }))}
                style={[styles.choice, { borderColor: selected ? theme.palette.text : theme.palette.border }]}>
                <View style={[styles.swatch, { backgroundColor: ECHO_ACCENTS[accent][theme.name] }]} />
                <AppText variant="meta">{ECHO_ACCENTS[accent].label}</AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="section" accessibilityRole="header">Appearance</AppText>
        <View style={styles.options}>
          {(["studio", "midnight"] as const).map((option) => {
            const selected = theme.preference === option;
            const palette = PALETTES[option];
            const label = option === "studio" ? "Studio light" : "Midnight dark";
            return (
              <Pressable key={option} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected, disabled: saving }}
                disabled={saving || !theme.preference} onPress={() => run(() => theme.setTheme(option))}
                style={[styles.theme, { backgroundColor: palette.background, borderColor: selected ? palette.text : palette.outline }]}>
                <View style={styles.themeArt}><EchoRings peaks={DEMO_PEAKS} color={palette.visual} thumbnail /></View>
                <AppText variant="meta" style={{ color: palette.text }}>{label}</AppText>
                {selected ? <Icon name="check" color={palette.text} size={16} /> : null}
              </Pressable>
            );
          })}
        </View>
        <PreferenceRow title="Follow device" selected={theme.preference === "system"}
          disabled={saving || !theme.preference} onPress={() => run(() => theme.setTheme("system"))} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.md, paddingVertical: SPACING.md },
  header: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  preview: { alignItems: "center", padding: SPACING.md, borderRadius: 18 },
  art: { width: "100%", maxWidth: 210 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  choice: { minHeight: 48, paddingHorizontal: SPACING.md, borderWidth: 1, borderRadius: 10,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACING.xs },
  swatch: { width: 13, height: 13, borderRadius: 7 },
  theme: { flex: 1, minWidth: 108, minHeight: 96, alignItems: "center", justifyContent: "center",
    gap: SPACING.xs, borderWidth: 1, borderRadius: 12, padding: SPACING.sm },
  themeArt: { width: 44 },
});
