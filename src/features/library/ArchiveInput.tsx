import { useState } from "react";
import { StyleSheet, TextInput, type TextInputProps } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { FONT, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/tokens";

export function ArchiveInput(props: TextInputProps) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      placeholderTextColor={palette.textMuted}
      onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
      style={[styles.input, { color: palette.text, borderColor: focused ? palette.text : palette.outline }, props.style,
        focused && { borderWidth: 1 }]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    fontFamily: FONT.sans,
    fontSize: 16,
    paddingHorizontal: SPACING.md,
  },
});
