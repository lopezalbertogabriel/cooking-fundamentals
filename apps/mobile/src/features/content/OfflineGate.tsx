// Shown on cold launch when there's no AsyncStorage cache AND the
// network fetch failed — the content store has nothing to render.
//
// Once the user has launched the app online at least once, the cache
// hydrates instantly on subsequent launches and this gate stays out
// of the way.

import { useState } from "react";
import { View } from "react-native";

import { useContentStore } from "@/src/shared/content/store";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export function OfflineGate() {
  const refresh = useContentStore((s) => s.refresh);
  const [retrying, setRetrying] = useState(false);

  const onRetry = async () => {
    setRetrying(true);
    try {
      await refresh();
    } catch {
      // Store has already updated lastError; UI re-renders with the gate
      // still showing. No further action needed here.
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: space.lg }}>
        <Card style={{ gap: space.sm }}>
          <Text variant="title">Connect to the internet</Text>
          <Text variant="body">
            Cooking Fundamentals needs a connection on first launch to download
            the curriculum. After that, you can use the app offline.
          </Text>
        </Card>
        <Button label={retrying ? "Trying..." : "Try again"} onPress={onRetry} loading={retrying} />
      </View>
    </Screen>
  );
}
