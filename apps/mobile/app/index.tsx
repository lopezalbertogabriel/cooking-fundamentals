import { Link, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";
import { useAuth } from "@/src/features/auth/AuthContext";
import { useMasteryState } from "@/src/features/learning/useMasteryState";
import { content } from "@/src/shared/content";

export default function Index() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";
  const firstLesson = content.lessons[0];

  const { data: mastery, refresh } = useMasteryState();

  // Refresh mastery state when the screen regains focus (e.g. after the
  // user finishes a lesson and routes back home). The hook fetches once
  // on mount; this picks up changes from the lesson player path.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const totalConcepts = content.concepts.length;
  const masteredCount = Array.from(mastery.values()).filter(
    (s) => s.mastered_at !== null,
  ).length;
  const seenCount = mastery.size;

  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xs }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Phase 1 — Foundation
        </Text>

        {seenCount > 0 ? (
          <Text variant="small" muted style={{ marginTop: space.lg, textAlign: "center" }}>
            {masteredCount} of {totalConcepts} concept{totalConcepts === 1 ? "" : "s"} mastered
            {seenCount > masteredCount
              ? ` · ${seenCount - masteredCount} in progress`
              : ""}
          </Text>
        ) : null}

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
