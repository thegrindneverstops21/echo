import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeProvider";
import { SPACING } from "../../theme/tokens";
import { useReducedMotion } from "./useReducedMotion";

export function ActionSheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  return (
    <Modal transparent animationType={reduced ? "none" : "slide"} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.scrim}>
        <SafeAreaView edges={["bottom", "left", "right"]} accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: palette.surface }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "#0008" },
  sheet: { maxHeight: "85%", borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  content: { padding: SPACING.xl, gap: SPACING.md },
});
