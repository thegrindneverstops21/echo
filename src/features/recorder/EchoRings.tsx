import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../../theme/ThemeProvider";
import type { EchoForm } from "../../storage/echoAppearance";

const POINTS = 48;
const CENTER = 120;

function contour(index: number, count: number, peak: number | null, form: EchoForm) {
  const radius = 12 + (index + 1) * 87 / count;
  const strength = (peak ?? 0) * Math.min(5, 36 / count);
  const harmonic = form === "Pulse" ? 7 : form === "Bloom" ? 3 : 4;
  const phase = index * (form === "Bloom" ? 0.42 : 0.17);
  const points = Array.from({ length: POINTS }, (_, point) => {
    const angle = point * 2 * Math.PI / POINTS;
    const r = radius + strength * (Math.sin(harmonic * angle + phase) + 0.32 * Math.cos(2 * angle - phase));
    return [CENTER + r * Math.cos(angle), CENTER + r * Math.sin(angle)];
  });
  const midpoint = (a: number[], b: number[]) => ((a[0] + b[0]) / 2).toFixed(2) + " " + ((a[1] + b[1]) / 2).toFixed(2);
  return "M" + midpoint(points[POINTS - 1], points[0]) + points.map((point, i) =>
    "Q" + point.map((coordinate) => coordinate.toFixed(2)).join(" ") + " " + midpoint(point, points[(i + 1) % POINTS]),
  ).join("") + "Z";
}

export function EchoRings({ peaks, thumbnail = false, form, color }: {
  peaks: readonly (number | null)[];
  thumbnail?: boolean;
  form?: EchoForm;
  color?: string;
}) {
  const { palette, echoForm, echoAccent } = useTheme();
  const selectedForm = form ?? echoForm;
  const stroke = color ?? echoAccent ?? palette.visual;
  const paths = useMemo(() => peaks.map((peak, index) => contour(index, peaks.length, peak, selectedForm)), [peaks, selectedForm]);
  return (
    <View style={styles.canvas} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet">
        {paths.length ? paths.map((d, index) => (
          <Path key={index} d={d} fill="none" stroke={stroke}
            strokeWidth={thumbnail ? 3.4 : 1.05 + (peaks[index] ?? 0) * 1.6}
            opacity={peaks[index] === null ? 0.26 : 0.43 + (peaks[index] ?? 0) * 0.57} />
        )) : (
          <>
            <Circle cx={CENTER} cy={CENTER} r={73} stroke={stroke} strokeWidth={thumbnail ? 5 : 1.6} fill="none" />
            <Circle cx={CENTER} cy={CENTER} r={53} stroke={stroke} strokeWidth={thumbnail ? 4 : 1.2} opacity={0.55} fill="none" />
          </>
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { width: "100%", aspectRatio: 1, maxWidth: 340, alignSelf: "center" },
});
