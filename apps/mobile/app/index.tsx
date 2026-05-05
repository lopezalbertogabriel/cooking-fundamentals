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

  // List every lesson whose prereqs are satisfied. With requires_lesson_ids
  // empty for foundational lessons, both Salt 101 and Fat 101 unlock from
  // the start. As cross-branch dependencies land (e.g. l_salt_601 needing
  // l_fat_101), this naturally hides locked lessons until prereqs clear.
  const completedLessonIds = new Set<string>(); // wired in Phase 4-min — empty for now
  const unlockedLessons = content.lessons.filter((l) =>
    l.requires_lesson_ids.every((id) => completedLessonIds.has(id)),
  );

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
        {unlockedLessons.map((lesson) => (
          <Link key={lesson.id} href={`/lesson/${lesson.id}`} asChild>
            <Button label={lesson.title} size="lg" fullWidth />
          </Link>
        ))}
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
