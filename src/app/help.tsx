import { useState } from "react";
import { router } from "expo-router";
import { ScrollView, Share, StyleSheet } from "react-native";
import { ArchiveInput } from "../features/library/ArchiveInput";
import { toMessage } from "../shared/errors";
import { AppText } from "../shared/ui/AppText";
import { CompactAction } from "../shared/ui/PrimaryAction";
import { IconAction } from "../shared/ui/IconAction";
import { Screen } from "../shared/ui/Screen";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { SPACING } from "../theme/tokens";

export default function HelpScreen() {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const shareDraft = async () => {
    const message = draft.trim();
    if (!message) return;
    setError(null);
    try {
      await Share.share({ message });
    } catch (cause) {
      setError(toMessage(cause));
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <IconAction icon="back" label="Back to settings" onPress={() => router.dismissTo("/settings")} />
        <AppText variant="section" accessibilityRole="header">Help & feedback</AppText>
        <AppText variant="section" accessibilityRole="header">Record and play</AppText>
        <AppText>Tap Record. In Prepared mode, tap Start recording when ready. Allow microphone access if asked, then tap Stop and save. Tap Play on a recording, then Open player to seek using the progress bar.</AppText>
        <AppText>Tap Add bookmark while recording to mark a moment. Open the player and tap a bookmark time to jump to it.</AppText>
        <AppText variant="section" accessibilityRole="header">Find and manage recordings</AppText>
        <AppText>Search by title. Open a recording’s Options to rename it, add it to favourites, or delete it.</AppText>
        <AppText variant="section" accessibilityRole="header">Feedback draft</AppText>
        <AppText>Write a draft and choose where to share it.</AppText>
        <ArchiveInput
          accessibilityLabel="Feedback draft"
          placeholder="Describe what happened or what could improve"
          multiline
          value={draft}
          onChangeText={setDraft}
          style={styles.draft}
        />
        {error ? <StatusBanner message={error} /> : null}
        <CompactAction label="Share draft" disabled={!draft.trim()} onPress={() => void shareDraft()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.md, paddingVertical: SPACING.lg },
  draft: { minHeight: 112, textAlignVertical: "top", paddingVertical: SPACING.md },
});
