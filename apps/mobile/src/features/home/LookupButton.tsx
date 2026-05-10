// Top-right button on home that opens the lookup browser.

import { useRouter } from "expo-router";
import { Pressable } from "react-native";

import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";

export function LookupButton() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open lookup"
      onPress={() => router.push("/library")}
      style={{
        paddingHorizontal: space.md,
        paddingVertical: space.sm,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <Text variant="small" muted>
        Lookup
      </Text>
    </Pressable>
  );
}
