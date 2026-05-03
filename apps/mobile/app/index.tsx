import { Link } from "expo-router";
import { View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Index() {
  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text variant="h1" style={{ marginBottom: space.xs }}>
          Cooking Fundamentals
        </Text>
        <Text variant="body" muted>
          Phase 1 — Foundation
        </Text>
      </View>

      {__DEV__ ? (
        <View style={{ paddingBottom: space.lg }}>
          <Link href="/dev/kitchen-sink" asChild>
            <Button label="Open kitchen sink (dev)" variant="secondary" fullWidth />
          </Link>
        </View>
      ) : null}
    </Screen>
  );
}
