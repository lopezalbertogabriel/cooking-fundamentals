import { Link, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { colors, space } from "@/src/shared/theme";
import { useAuth } from "@/src/features/auth/AuthContext";
import { useMasteryState } from "@/src/features/learning/useMasteryState";
import { content } from "@/src/shared/content";

export default function Index() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";

  const { data: mastery, refresh } = useMasteryState();

  // Refresh on screen focus so the count updates after returning from
  // a lesson. The hook fetches once on mount; this picks up writes
  // from the lesson player path.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  // completedLessonIds wires up to a real persistence path in Milestone B
  // (lesson_completion table). Until then, only lessons with empty
  // requires_lesson_ids unlock — which matches current content.
  const completedLessonIds = new Set<string>();

  return (
    <Screen scroll>
      <View style={{ alignItems: "center", gap: space.xs, marginBottom: space.xl }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Master the four levers
        </Text>
      </View>

      <View style={{ gap: space.md }}>
        {content.branches.map((branch, index) => {
          const branchMastered = branch.concept_ids.filter(
            (cid) => mastery.get(cid)?.mastered_at,
          ).length;
          const branchTotal = branch.concept_ids.length;
          const unlockedLessons = branch.lessons.filter((l) =>
            l.requires_lesson_ids.every((id) => completedLessonIds.has(id)),
          );

          return (
            <Animated.View
              key={branch.branch_id}
              entering={FadeInDown.duration(350).delay(index * 80)}
            >
              <Card>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: space.xs,
                  }}
                >
                  <Text variant="h2">{branch.title}</Text>
                  {branchTotal > 0 ? (
                    <Text variant="small" muted>
                      {branchMastered}/{branchTotal} mastered
                    </Text>
                  ) : null}
                </View>
                <Text variant="body" muted>
                  {branch.description}
                </Text>
                {unlockedLessons.length > 0 ? (
                  <View style={{ marginTop: space.md, gap: space.sm }}>
                    {unlockedLessons.map((lesson) => (
                      <Link key={lesson.id} href={`/lesson/${lesson.id}`} asChild>
                        <Button label={lesson.title} size="md" fullWidth />
                      </Link>
                    ))}
                  </View>
                ) : null}
              </Card>
            </Animated.View>
          );
        })}
      </View>

      <View style={{ marginTop: space.xxl, gap: space.sm }}>
        {email ? (
          <Text
            variant="small"
            muted
            style={{ textAlign: "center", color: colors.fgMuted }}
          >
            Signed in as {email}
          </Text>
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
