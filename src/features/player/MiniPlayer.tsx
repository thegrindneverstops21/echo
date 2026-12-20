import { Pressable, StyleSheet, View } from "react-native";
import { formatClock } from "../../shared/format";
import { AppText } from "../../shared/ui/AppText";
import { Icon, IconAction } from "../../shared/ui/IconAction";
import type { Recording } from "../../storage/recordingsRepository";
import { useTheme } from "../../theme/ThemeProvider";
import { SPACING } from "../../theme/tokens";
import { EchoRings } from "../recorder/EchoRings";

export function MiniPlayer({ recording, playing, position, duration, onExpand, onToggle, onClose }: {
  recording: Recording; playing: boolean; position: number; duration: number;
  onExpand: () => void; onToggle: () => void; onClose: () => void;
}) {
  const { palette } = useTheme();
  const total = duration || recording.durationMs || 0;
  const progress = total > 0 ? Math.max(0, Math.min(1, position / total)) : 0;
  return (
    <View style={[styles.player, { backgroundColor: palette.surface }]}>
      <View style={styles.row}>
        <Pressable style={styles.body} accessibilityRole="button" accessibilityLabel={"Open player for " + recording.title} onPress={onExpand}>
          <View style={styles.artwork}><EchoRings peaks={recording.envelope?.peaks ?? []} thumbnail /></View>
          <View style={styles.text}>
            <AppText numberOfLines={1}>{recording.title}</AppText>
            <AppText variant="meta" tone="textMuted">{formatClock(position)} / {formatClock(total)}</AppText>
          </View>
          <View style={styles.expand}><Icon name="down" size={15} color={palette.textMuted} /></View>
        </Pressable>
        <IconAction icon={playing ? "pause" : "play"} label={playing ? "Pause" : "Play"} onPress={onToggle} />
        <IconAction icon="close" label="Close player" onPress={onClose} />
      </View>
      <View style={[styles.track, { backgroundColor: palette.border }]}>
        <View style={{ width: (progress * 100 + "%") as `${number}%`, height: 2, backgroundColor: palette.signal }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  player: { borderRadius: 16, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: SPACING.xs },
  body: { flex: 1, minWidth: 0, minHeight: 56, flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  artwork: { width: 34 },
  text: { flex: 1, minWidth: 0, paddingVertical: SPACING.xs },
  expand: { transform: [{ rotate: "180deg" }] },
  track: { height: 2 },
});
