import {
  Text as RNText,
  type TextProps as RNTextProps,
  type TextStyle,
} from "react-native";

import { colors, type } from "../theme";

type Variant = "small" | "body" | "title" | "h2" | "h1";

type Props = RNTextProps & {
  variant?: Variant;
  muted?: boolean;
  weight?: TextStyle["fontWeight"];
};

const VARIANT_WEIGHT: Record<Variant, TextStyle["fontWeight"]> = {
  small: "400",
  body: "400",
  title: "600",
  h2: "600",
  h1: "700",
};

export function Text({
  variant = "body",
  muted = false,
  weight,
  style,
  ...rest
}: Props) {
  return (
    <RNText
      style={[
        type[variant],
        {
          color: muted ? colors.fgMuted : colors.fg,
          fontWeight: weight ?? VARIANT_WEIGHT[variant],
        },
        style,
      ]}
      {...rest}
    />
  );
}
