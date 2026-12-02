import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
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
  bookmarks?: readonly number[];
  onSeek: (seconds: number) => void;
}

const CENTER = 120;
const RADIUS = 108;
const TURN = Math.PI * 2;
function pointAt(fraction: number) {
  const angle = fraction * TURN;
  return { cx: CENTER + Math.sin(angle) * RADIUS, cy: CENTER - Math.cos(angle) * RADIUS };
}

export function CircularSeek({ peaks, positionMs, durationMs, bookmarks = [], onSeek }: Props) {
  const { palette } = useTheme();
  const [size, setSize] = useState(0);
  const enabled = durationMs > 0;
  const progress = enabled ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;
  return (
    <View style={styles.control}>
      <Pressable accessible={false} importantForAccessibility="no-hide-descendants" disabled={!enabled}
        onLayout={({ nativeEvent }) => setSize(nativeEvent.layout.width)}
        onPress={({ nativeEvent }) => {
          const fraction = circularSeekFraction(nativeEvent.locationX, nativeEvent.locationY, size);
          if (fraction !== null) onSeek(fraction * durationMs / MS_PER_SECOND);
        }}
        style={styles.target}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <EchoRings peaks={peaks} />
          <View style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="0 0 240 240">
              <Circle cx={CENTER} cy={CENTER} r={RADIUS} stroke={palette.outline} strokeWidth={1} fill="none" />
              {enabled && progress > 0 && progress < 1 ? <Circle cx={CENTER} cy={CENTER} r={RADIUS}
                rotation={-90} originX={CENTER} originY={CENTER} stroke={palette.signal} strokeWidth={2} fill="none"
                strokeDasharray={[RADIUS * TURN * progress, RADIUS * TURN]} /> : null}
              {enabled ? bookmarks.map((time) => (
                <Circle key={time} {...pointAt(Math.min(1, time / durationMs))} r={2.5} fill={palette.visual} />
              )) : null}
              {enabled ? <Circle {...pointAt(progress)} r={5} fill={palette.signal} /> : null}
            </Svg>
          </View>
        </View>
      </Pressable>
      {enabled ? <AppText variant="meta" tone="textMuted" style={styles.hint}>Tap the outer ring to seek</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  control: { gap: SPACING.xs },
  target: { width: "100%", maxWidth: 296, aspectRatio: 1, alignSelf: "center", direction: "ltr" },
  hint: { textAlign: "center" },
});
