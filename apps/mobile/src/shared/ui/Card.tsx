import { View, type ViewProps } from "react-native";

import { colors, radius, space, type SpaceToken } from "../theme";

type Props = ViewProps & {
  padding?: SpaceToken;
  bordered?: boolean;
};

export function Card({
  children,
  padding = "lg",
  bordered = true,
  style,
  ...rest
}: Props) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.bg,
          borderRadius: radius.lg,
          padding: space[padding],
          borderWidth: bordered ? 1 : 0,
          borderColor: colors.border,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}
