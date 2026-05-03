import { useState } from "react";
import { ActivityIndicator, Pressable, type ViewStyle } from "react-native";

import { colors, radius, space } from "../theme";
import { Text } from "./Text";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
}: Props) {
  const [pressed, setPressed] = useState(false);

  const variantStyle: ViewStyle =
    variant === "primary"
      ? { backgroundColor: colors.primary }
      : variant === "secondary"
        ? { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.border }
        : { backgroundColor: "transparent" };

  const labelColor = variant === "primary" ? colors.primaryFg : colors.fg;

  const minHeight = size === "lg" ? 52 : 44;
  const paddingV = size === "lg" ? space.md : space.sm;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        {
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          paddingVertical: paddingV,
          paddingHorizontal: space.lg,
          borderRadius: radius.md,
          minHeight,
          width: fullWidth ? "100%" : undefined,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        variantStyle,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <Text style={{ color: labelColor }} weight="600">
          {label}
        </Text>
      )}
    </Pressable>
  );
}
