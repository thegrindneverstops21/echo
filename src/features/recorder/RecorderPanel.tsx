import { Linking, StyleSheet, View } from "react-native";
import { AppText } from "../../shared/ui/AppText";
import { IconAction } from "../../shared/ui/IconAction";
import { EchoDock } from "../../shared/ui/EchoDock";
import { StatusBanner } from "../../shared/ui/StatusBanner";
import { formatClock } from "../../shared/format";
import { SPACING } from "../../theme/tokens";
import { useTheme } from "../../theme/ThemeProvider";
import type { EchoEnvelope } from "../../audio/echoEnvelope";
import type { RecorderPhase, SessionError } from "../../audio/useRecorderSession";
import { EchoRings } from "./EchoRings";

interface Props {
  phase: RecorderPhase;
  elapsedMs: number;
  error: SessionError | null;
  envelope: EchoEnvelope;
  bookmarkCount: number;
  mark: () => void;
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
}

const status: Record<RecorderPhase, string> = {
  idle: "Ready · Microphone off",
  preparing: "Checking microphone…",
  recording: "Recording",
  paused: "Recording paused",
  finalising: "Saving recording…",
};

export function RecorderPanel(props: Props) {
  const { phase, elapsedMs, error, onStart, onStop, onPause, onResume, bookmarkCount } = props;
  const { palette } = useTheme();
  const recording = phase === "recording";
  const paused = phase === "paused";
  const canStop = recording || paused;
  const busy = phase === "preparing" || phase === "finalising";
  return (
    <View style={styles.panel}>
      <View style={styles.status}>
        <View style={[styles.dot, { backgroundColor: recording ? palette.signal : palette.outline }]} />
        <AppText variant="meta" accessibilityLiveRegion="polite">{status[phase]}</AppText>
      </View>
      <View style={styles.canvas}><EchoRings peaks={props.envelope.peaks} /></View>
      <AppText variant="timer" style={styles.timer} accessibilityLabel={"Elapsed " + formatClock(elapsedMs)}>
        {formatClock(elapsedMs)}
      </AppText>
      {error ? (
        <StatusBanner message={error.message} actionLabel={error.canOpenSettings ? "Open settings" : undefined}
          onAction={() => void Linking.openSettings().catch(() => undefined)} />
      ) : null}
      <EchoDock
        start={canStop ? <IconAction icon={paused ? "play" : "pause"} label={paused ? "Resume recording" : "Pause recording"} onPress={paused ? onResume : onPause} /> : null}
        center={<IconAction icon={canStop || phase === "finalising" ? "stop" : "record"}
          label={canStop ? "Stop and save" : phase === "idle" ? "Start recording" : status[phase]}
          tone="signal" disabled={busy} onPress={canStop ? onStop : onStart} />}
        end={canStop ? (
            <>
              <IconAction icon="bookmark" label={bookmarkCount === 100 ? "Bookmark limit reached" : "Add bookmark"}
                disabled={!recording || bookmarkCount === 100} onPress={props.mark} />
              {bookmarkCount > 0 ? <AppText variant="meta" accessibilityLiveRegion="polite" accessibilityLabel={bookmarkCount + " bookmarks"}>{bookmarkCount}</AppText> : null}
            </>
          ) : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: SPACING.md, alignItems: "stretch", paddingBottom: SPACING.lg },
  status: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: SPACING.sm },
  dot: { width: 7, height: 7, borderRadius: 4 },
  canvas: { width: "100%", maxWidth: 304, alignSelf: "center" },
  timer: { textAlign: "center" },
});
