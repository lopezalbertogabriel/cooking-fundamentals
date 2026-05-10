// Top-right button that opens the lookup browser. Wired to a
// placeholder route until Phase 6 lands /library — for now, tapping
// just shows a brief "coming soon" alert so the spot is established
// in the layout.

import { Alert, Pressable } from "react-native";

import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";

export function LookupButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open lookup"
      onPress={() =>
        Alert.alert(
          "Coming soon",
          "The lookup browser ships in Phase 6. You’ll be able to revisit any section you’ve mastered.",
        )
      }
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
