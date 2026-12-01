import { Linking, StyleSheet, View } from "react-native";
import { AppText } from "../../shared/ui/AppText";
import { PrimaryAction } from "../../shared/ui/PrimaryAction";
import { StatusBanner } from "../../shared/ui/StatusBanner";
import { formatClock } from "../../shared/format";
import { METER_FLOOR_DB } from "../../shared/constants";
import { SPACING } from "../../theme/tokens";
import { useTheme } from "../../theme/ThemeProvider";
import type { MeterSummary } from "../../audio/meterSummary";
import type { EchoEnvelope } from "../../audio/echoEnvelope";
import { EchoRings } from "./EchoRings";
import type {
  RecorderPhase,
  SessionError,
} from "../../audio/useRecorderSession";

interface Props {
  phase: RecorderPhase;
  elapsedMs: number;
  levelDb: number | null;
  error: SessionError | null;
  summary: MeterSummary | null;
  envelope: EchoEnvelope;
  bookmarkCount: number;
  mark: () => void;
  onStart: () => void;
  onStop: () => void;
  onResume: () => void;
}

const STATUS_LABEL: Record<RecorderPhase, string> = {
  idle: "MIC OFF",
  preparing: "CHECKING MICROPHONE",
  recording: "RECORDING",
  paused: "RECORDING PAUSED",
  finalising: "SAVING",
};

const fmtDb = (value: number | null) =>
  value === null ? "n/a" : `${value.toFixed(1)} dB`;

export function RecorderPanel(props: Props) {
  const { phase, elapsedMs, error, onStart, onStop } = props;
  const isRecording = phase === "recording";
  const canStop = isRecording || phase === "paused";
  return (
    <View style={styles.panel}>
      <AppText
        variant="meta"
        tone={isRecording ? "signal" : "textMuted"}
        accessibilityLiveRegion="polite"
      >
        {STATUS_LABEL[phase]}
      </AppText>
      <AppText
        variant="timer"
        accessibilityLabel={`Elapsed ${formatClock(elapsedMs)}`}
      >
        {formatClock(elapsedMs)}
      </AppText>
      <EchoRings peaks={props.envelope.peaks} />
      <MeterReadout {...props} />
      {error ? <ErrorBlock error={error} /> : null}
      {isRecording ? (
        <PrimaryAction
          label={props.bookmarkCount === 100 ? "Bookmark limit reached" : "Add bookmark"}
          disabled={props.bookmarkCount === 100}
          onPress={props.mark}
        />
      ) : null}
      {props.bookmarkCount > 0 ? (
        <AppText variant="meta" accessibilityLiveRegion="polite">
          {props.bookmarkCount} {props.bookmarkCount === 1 ? "bookmark" : "bookmarks"}
        </AppText>
      ) : null}
      {phase === "paused" ? <PrimaryAction label="Resume recording" onPress={props.onResume} /> : null}
      <PrimaryAction
        kind={canStop ? "neutral" : "record"}
        label={canStop ? "Stop and save" : "Start recording"}
        disabled={phase === "preparing" || phase === "finalising"}
        onPress={canStop ? onStop : onStart}
      />
    </View>
  );
}

function ErrorBlock({ error }: { error: SessionError }) {
  const action = error.canOpenSettings ? "Open settings" : undefined;
  return (
    <StatusBanner
      message={error.message}
      actionLabel={action}
      onAction={() => void Linking.openSettings()}
    />
  );
}

// Spike S04 diagnostics: real recorder metering only, no simulated values.
function MeterReadout({ phase, levelDb, summary }: Props) {
  const { palette } = useTheme();
  const fill =
    levelDb === null
      ? 0
      : Math.min(Math.max((levelDb - METER_FLOOR_DB) / -METER_FLOOR_DB, 0), 1);
  if (phase !== "recording" && !summary) return null;
  return (
    <View style={styles.meter}>
      <AppText variant="meta" tone="textMuted">
        INPUT LEVEL · S04 DIAGNOSTIC
      </AppText>
      {phase === "recording" ? (
        <>
          <View
            style={[
              styles.track,
              {
                backgroundColor: palette.surface,
                borderColor: palette.outline,
              },
            ]}
          >
            <View
              style={{
                width: `${fill * 100}%`,
                height: "100%",
                backgroundColor: palette.signal,
              }}
            />
          </View>
          <AppText variant="meta">{fmtDb(levelDb)}</AppText>
        </>
      ) : summary ? (
        <AppText variant="meta">
          {`Last take: ${summary.samples} samples (${summary.samplesPerSecond.toFixed(1)}/s), ` +
            `min ${fmtDb(summary.minDb)}, median ${fmtDb(summary.medianDb)}, ` +
            `max ${fmtDb(summary.maxDb)}, missing ${summary.missing}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: SPACING.md, paddingVertical: SPACING.xxl },
  meter: { gap: SPACING.xs },
  track: { height: 10, borderWidth: 1, borderRadius: 5, overflow: "hidden" },
});
