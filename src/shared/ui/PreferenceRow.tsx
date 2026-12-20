import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "./AppText";
import { Icon } from "./IconAction";
import { useTheme } from "../../theme/ThemeProvider";
import { MIN_TOUCH_TARGET, SPACING } from "../../theme/tokens";

export function PreferenceRow({ title, detail, selected, disabled, onPress }: {
  title: string; detail?: string; selected?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={{ checked: selected, disabled }} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surface : undefined }]}>
      <View style={styles.text}>
        <AppText>{title}</AppText>
        {detail ? <AppText variant="meta" tone="textMuted">{detail}</AppText> : null}
      </View>
      {selected ? <Icon name="check" color={palette.text} size={20} /> : selected === undefined ? (
        <View style={styles.chevron}><Icon name="back" color={palette.textMuted} size={18} /></View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.md, minHeight: MIN_TOUCH_TARGET,
    paddingVertical: SPACING.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, gap: SPACING.xs },
  chevron: { transform: [{ rotate: "180deg" }] },
});
