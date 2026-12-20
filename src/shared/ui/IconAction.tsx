import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";
import { MIN_TOUCH_TARGET } from "../../theme/tokens";

const paths = {
  back: "M15 5l-7 7 7 7",
  down: "M5 9l7 7 7-7",
  close: "M6 6l12 12M18 6L6 18",
  play: "M9 5l11 7-11 7z",
  pause: "M9 5v14M15 5v14",
  stop: "M7 7h10v10H7z",
  bookmark: "M7 4h10v16l-5-4-5 4z",
  options: "M5 12h.01M12 12h.01M19 12h.01",
  search: "M15.5 15.5L20 20M17 10.5A6.5 6.5 0 1 1 4 10.5a6.5 6.5 0 0 1 13 0z",
  archive: "M4 8h16v12H4zM3 4h18v4H3zM9 12h6",
  studio: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
  settings: "M10 3h4l1 3 3 .5 2 3-1.5 2.5 1.5 2.5-2 3-3 .5-1 3h-4l-1-3-3-.5-2-3L5.5 12 4 9.5l2-3L9 6zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  check: "M5 12l4 4L19 6",
  forward: "M8 5l10 7-10 7zM20 5v14",
  rewind: "M16 5L6 12l10 7zM4 5v14",
} as const;

export type IconName = keyof typeof paths | "record";

export function Icon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {name === "record" ? <Circle cx={12} cy={12} r={6} fill={color} /> : (
          <Path d={paths[name]} fill={name === "play" || name === "stop" ? color : "none"}
            stroke={color} strokeWidth={name === "options" ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" />
        )}
      </Svg>
    </View>
  );
}

export function IconAction({ icon, label, onPress, disabled, selected, expanded, tone = "flat", style }: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  expanded?: boolean;
  tone?: "flat" | "neutral" | "signal";
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  const fill = tone === "signal" ? palette.signal : tone === "neutral" ? palette.surface : "transparent";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled, selected, expanded }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        styles.control, tone !== "flat" && styles.round,
        { backgroundColor: pressed && tone === "flat" ? palette.surface : fill, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <Icon name={icon} color={tone === "signal" ? palette.onSignal : palette.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  control: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  round: { width: 64, height: 64, borderRadius: 32 },
});
