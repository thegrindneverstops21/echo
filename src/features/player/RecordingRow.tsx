import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "../../shared/ui/AppText";
import { CompactAction } from "../../shared/ui/PrimaryAction";
import { IconAction } from "../../shared/ui/IconAction";
import { formatClock, formatLocalTime } from "../../shared/format";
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
  playing: boolean;
  onToggle: () => void;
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
  const [optionsOpen, setOptionsOpen] = useState(false);
  const verb = isActive && isPlaying ? "Pause" : "Play";
  const runOption = (action: () => void) => {
    setOptionsOpen(false);
    action();
  };
  return (
    <View style={[styles.entry, { borderBottomColor: palette.border, backgroundColor: isActive ? palette.surface : undefined }]}>
      <View style={styles.row}>
        <View style={styles.artwork}>
          <EchoRings peaks={recording.envelope?.peaks ?? []} thumbnail />
        </View>
        <View style={styles.text}>
          <AppText variant="body" numberOfLines={2}>
            {recording.title}
          </AppText>
          <AppText variant="meta" tone="textMuted">
            {recording.durationMs === null
              ? formatLocalTime(recording.createdAtMs)
              : `${formatLocalTime(recording.createdAtMs)} · ${formatClock(recording.durationMs)}`}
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
          <IconAction icon={verb === "Pause" ? "pause" : "play"} label={verb + " " + recording.title} onPress={onToggle} disabled={deleting} />
        ) : null}
        <IconAction icon="options"
          label={(optionsOpen ? "Hide options for " : "Options for ") + recording.title}
          expanded={optionsOpen}
          onPress={() => setOptionsOpen(!optionsOpen)}
          disabled={deleting}
        />
      </View>
    </View>
    {optionsOpen ? (
      <View style={styles.options}>
        {recording.state === "ready" ? (
          <CompactAction
            label={recording.favourite ? "Unfavourite" : "Favourite"}
            onPress={() => runOption(props.onFavourite)}
            disabled={deleting}
          />
        ) : null}
        {recording.state !== "purging" ? (
          <CompactAction label="Rename" onPress={() => runOption(props.onRename)} disabled={deleting} />
        ) : null}
        <CompactAction
          destructive
          label={recording.state === "purging" ? "Retry delete" : "Delete"}
          onPress={() => runOption(props.onDelete)}
          disabled={deleting}
        />
      </View>
    ) : null}
    </View>
  );
}

export function PlaybackStrip({
  positionMs,
  playerDurationMs,
  recording,
  onSkip,
  onSeek,
  playing,
  onToggle,
}: TimelineProps) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const total =
    playerDurationMs > 0 ? playerDurationMs : (recording.durationMs ?? 0);
  const position = Math.min(Math.max(positionMs, 0), total);
  const progress = total > 0 ? position / total : 0;
  return (
    <View>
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
      <View style={styles.time}>
        <AppText variant="meta">{formatClock(position)}</AppText>
        <AppText variant="meta" tone="textMuted">{formatClock(total)}</AppText>
      </View>
      <View style={styles.strip}>
        <IconAction icon="rewind" label={`Back ${SKIP_SECONDS} seconds`} disabled={!playerDurationMs} onPress={() => onSkip(-1)} />
        <IconAction icon={playing ? "pause" : "play"} label={playing ? "Pause" : "Play"} tone="neutral" onPress={onToggle} />
        <IconAction icon="forward" label={`Forward ${SKIP_SECONDS} seconds`} disabled={!playerDurationMs} onPress={() => onSkip(1)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { paddingVertical: SPACING.sm, borderBottomWidth: StyleSheet.hairlineWidth, gap: SPACING.xs },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  text: { flex: 1, minWidth: 0, gap: SPACING.xs },
  artwork: { width: 48 },
  actions: { flexDirection: "row", alignItems: "center" },
  options: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  seekArea: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", direction: "ltr" },
  track: { height: SPACING.xs, borderRadius: RADIUS.round, overflow: "hidden" },
  time: { flexDirection: "row", justifyContent: "space-between", marginTop: -SPACING.sm },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    justifyContent: "center",
    marginTop: SPACING.md,
  },
});
