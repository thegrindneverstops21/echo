import { StyleSheet, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";

export function EchoRings({ peaks, thumbnail = false }: {
  peaks: readonly (number | null)[];
  thumbnail?: boolean;
}) {
  const { palette } = useTheme();
  const rings = peaks.length ? peaks : [null];
  return (
    <View style={styles.object} accessible={false} importantForAccessibility="no-hide-descendants">
      {rings.map((peak, index) => {
        const size = 18 + index * 7;
        return (
          <View
            key={index}
            style={[
              styles.ring,
              {
                width: `${size}%`,
                height: `${size}%`,
                borderColor: palette.visual,
                borderWidth: thumbnail ? 1 : peak === null ? 1 : 1 + 2 * peak,
                opacity: peak === null ? 0.3 : 0.35 + 0.65 * peak,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  object: { width: "100%", maxWidth: 220, aspectRatio: 1, alignSelf: "center", alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", borderRadius: 999 },
});
