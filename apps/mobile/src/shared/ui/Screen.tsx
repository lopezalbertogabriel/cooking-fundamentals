import { ScrollView, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, space } from "../theme";

type Props = {
  children: React.ReactNode;
  padded?: boolean;
  scroll?: boolean;
  style?: ViewStyle;
};

export function Screen({ children, padded = true, scroll = false, style }: Props) {
  const innerPadding = padded ? { padding: space.lg } : undefined;
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[innerPadding, style]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, innerPadding, style]}>{children}</View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>{content}</SafeAreaView>
  );
}
