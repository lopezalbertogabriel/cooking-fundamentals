import { Link } from "expo-router";
import { View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";
import { useAuth } from "@/src/features/auth/AuthContext";
import { content } from "@/src/shared/content";

export default function Index() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";
  const firstLesson = content.lessons[0];

  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xs }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Phase 1 — Foundation
        </Text>
        {email ? (
          <Text variant="small" muted style={{ marginTop: space.md }}>
            Signed in as {email}
          </Text>
        ) : null}
      </View>

      <View style={{ paddingBottom: space.lg, gap: space.sm }}>
        {firstLesson ? (
          <Link href={`/lesson/${firstLesson.id}`} asChild>
            <Button label={`Start: ${firstLesson.title}`} size="lg" fullWidth />
          </Link>
        ) : null}
        <Button label="Sign out" variant="secondary" onPress={signOut} fullWidth />
        {__DEV__ ? (
          <Link href="/dev/kitchen-sink" asChild>
            <Button label="Open kitchen sink (dev)" variant="ghost" fullWidth />
          </Link>
        ) : null}
      </View>
    </Screen>
  );
}
