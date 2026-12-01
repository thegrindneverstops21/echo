import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "../../shared/ui/AppText";
import { CompactAction } from "../../shared/ui/PrimaryAction";
import { formatClock, formatDateTime } from "../../shared/format";
import { MS_PER_SECOND, SKIP_SECONDS } from "../../shared/constants";
import { MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/tokens";
import { useTheme } from "../../theme/ThemeProvider";
import type { Recording } from "../../storage/recordingsRepository";
import { EchoRings } from "../recorder/EchoRings";

interface TimelineProps {
  recording: Recording;
  positionMs: number;
  playerDurationMs: number;
  onSkip: (direction: 1 | -1) => void;
  onSeek: (seconds: number) => void;
}

interface Props {
  recording: Recording;
  isActive: boolean;
  isPlaying: boolean;
  onToggle: () => void;
  onRename: () => void;
  onFavourite: () => void;
  onDelete: () => void;
  deleting: boolean;
}

export function RecordingRow(props: Props) {
  const { recording, isActive, isPlaying, onToggle, deleting } = props;
  const { palette } = useTheme();
  const verb = isActive && isPlaying ? "Pause" : "Play";
  return (
    <View style={[styles.row, { borderBottomColor: palette.border }]}>
      <View style={styles.artwork}>
        <EchoRings peaks={recording.envelope?.peaks ?? []} thumbnail />
      </View>
      <View style={styles.text}>
        <AppText variant="body" numberOfLines={2}>
          {recording.title}
        </AppText>
        <AppText variant="meta" tone="textMuted">
          {`${formatDateTime(recording.createdAtMs)} · ${formatClock(recording.durationMs ?? 0)}`}
        </AppText>
        {recording.state === "purging" ? (
          <AppText variant="meta" tone="textMuted">Deletion incomplete</AppText>
        ) : null}
        {recording.state === "unavailable" ? (
          <AppText variant="meta" tone="textMuted">Audio file missing</AppText>
        ) : null}
        {recording.state === "failed" ? (
          <AppText variant="meta" tone="textMuted">Recording could not be saved</AppText>
        ) : null}
        {recording.state === "ready" && recording.recovered ? (
          <AppText variant="meta" tone="textMuted">Recovered recording</AppText>
        ) : null}
      </View>
      <View style={styles.actions}>
        {recording.state === "ready" ? (
          <>
            <CompactAction label={verb} onPress={onToggle} disabled={deleting} />
            <CompactAction
              label={recording.favourite ? "Unfavourite" : "Favourite"}
              onPress={props.onFavourite}
              disabled={deleting}
            />
          </>
        ) : null}
        {recording.state !== "purging" ? (
          <CompactAction label="Rename" onPress={props.onRename} disabled={deleting} />
        ) : null}
        <CompactAction
          label={recording.state === "purging" ? "Retry delete" : "Delete"}
          onPress={props.onDelete}
          disabled={deleting}
        />
      </View>
    </View>
  );
}

export function PlaybackStrip({
  positionMs,
  playerDurationMs,
  recording,
  onSkip,
  onSeek,
}: TimelineProps) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const total =
    playerDurationMs > 0 ? playerDurationMs : (recording.durationMs ?? 0);
  const position = Math.min(Math.max(positionMs, 0), total);
  const progress = total > 0 ? position / total : 0;
  return (
    <View>
      <AppText
        variant="meta"
        tone="signal"
      >{`${formatClock(position)} / ${formatClock(total)}`}</AppText>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={{
          min: 0,
          max: total,
          now: position,
          text: `${formatClock(position)} of ${formatClock(total)}`,
        }}
        accessibilityState={{ disabled: playerDurationMs <= 0 }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (playerDurationMs <= 0) return;
          if (nativeEvent.actionName === "increment") onSkip(1);
          if (nativeEvent.actionName === "decrement") onSkip(-1);
        }}
        disabled={playerDurationMs <= 0}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onPress={({ nativeEvent }) => {
          if (width > 0) {
            onSeek((nativeEvent.locationX / width) * playerDurationMs / MS_PER_SECOND);
          }
        }}
        style={styles.seekArea}
      >
        <View pointerEvents="none" style={[styles.track, { backgroundColor: palette.outline }]}>
          <View style={[styles.track, { width: `${progress * 100}%`, backgroundColor: palette.signal }]} />
        </View>
      </Pressable>
      <View style={styles.strip}>
        <CompactAction label={`-${SKIP_SECONDS}s`} disabled={!playerDurationMs} onPress={() => onSkip(-1)} />
        <CompactAction label={`+${SKIP_SECONDS}s`} disabled={!playerDurationMs} onPress={() => onSkip(1)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
    paddingVertical: SPACING.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: SPACING.xs },
  artwork: { width: 52 },
  actions: { gap: SPACING.xs },
  seekArea: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", direction: "ltr" },
  track: { height: SPACING.sm, borderRadius: RADIUS.round, overflow: "hidden" },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    flexWrap: "wrap",
  },
});
