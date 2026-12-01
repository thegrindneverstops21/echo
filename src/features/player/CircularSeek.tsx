import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MS_PER_SECOND } from "../../shared/constants";
import { AppText } from "../../shared/ui/AppText";
import { useTheme } from "../../theme/ThemeProvider";
import { SPACING } from "../../theme/tokens";
import { EchoRings } from "../recorder/EchoRings";
import { circularSeekFraction } from "./circularSeekFraction";

interface Props {
  peaks: readonly (number | null)[];
  positionMs: number;
  durationMs: number;
  onSeek: (seconds: number) => void;
}

export function CircularSeek({ peaks, positionMs, durationMs, onSeek }: Props) {
  const { palette } = useTheme();
  const [size, setSize] = useState(0);
  const enabled = durationMs > 0;
  const progress = enabled ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;
  const angle = progress * 2 * Math.PI;
  const radius = size * 0.45;
  const left = size / 2 + Math.sin(angle) * radius - MARKER_SIZE / 2;
  const top = size / 2 - Math.cos(angle) * radius - MARKER_SIZE / 2;

  return (
    <View style={styles.control}>
      <Pressable
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        disabled={!enabled}
        onLayout={({ nativeEvent }) => setSize(nativeEvent.layout.width)}
        onPress={({ nativeEvent }) => {
          const fraction = circularSeekFraction(nativeEvent.locationX, nativeEvent.locationY, size);
          if (fraction !== null) onSeek(fraction * durationMs / MS_PER_SECOND);
        }}
        style={styles.target}
      >
        <View pointerEvents="none" style={styles.artwork}>
          <EchoRings peaks={peaks} />
          <View style={[styles.track, { borderColor: palette.outline }]} />
          {enabled && size > 0 ? (
            <View style={[styles.marker, { left, top, backgroundColor: palette.signal }]} />
          ) : null}
        </View>
      </Pressable>
      {enabled ? (
        <AppText variant="meta" tone="textMuted" style={styles.hint}>
          Tap the outer ring to seek
        </AppText>
      ) : null}
    </View>
  );
}

const MARKER_SIZE = 12;
const styles = StyleSheet.create({
  control: { gap: SPACING.xs },
  target: { width: "100%", maxWidth: 220, aspectRatio: 1, alignSelf: "center", direction: "ltr" },
  artwork: { flex: 1, alignItems: "center", justifyContent: "center" },
  track: { position: "absolute", width: "90%", height: "90%", borderWidth: 1, borderRadius: 999 },
  marker: { position: "absolute", width: MARKER_SIZE, height: MARKER_SIZE, borderRadius: MARKER_SIZE / 2 },
  hint: { textAlign: "center" },
});
