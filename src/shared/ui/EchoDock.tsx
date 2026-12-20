import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { SPACING } from "../../theme/tokens";

export function EchoDock({ start, center, end }: { start?: ReactNode; center: ReactNode; end?: ReactNode }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.dock, { backgroundColor: palette.surface }]}>
      <View style={styles.slot}>{start}</View>
      {center}
      <View style={styles.slot}>{end}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { flexDirection: "row", alignItems: "center", justifyContent: "space-evenly", borderRadius: 27, paddingVertical: SPACING.sm },
  slot: { width: 72, minHeight: 48, alignItems: "center", justifyContent: "center" },
});
