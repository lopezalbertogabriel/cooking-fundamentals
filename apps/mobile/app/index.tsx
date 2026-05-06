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
import { useCompletedLessons } from "@/src/features/learning/completion";
import { useMasteryState } from "@/src/features/learning/useMasteryState";
import { content } from "@/src/shared/content";

export default function Index() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";

  const { data: mastery, refresh: refreshMastery } = useMasteryState();
  const { data: completedLessonIds, refresh: refreshCompletions } = useCompletedLessons();

  // Refresh on screen focus so both mastery and completion state pick
  // up writes from the lesson player after returning home.
  useFocusEffect(
    useCallback(() => {
      void refreshMastery();
      void refreshCompletions();
    }, [refreshMastery, refreshCompletions]),
  );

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
                {branch.lessons.length > 0 ? (
                  <View style={{ marginTop: space.md, gap: space.sm }}>
                    {branch.lessons.map((lesson) => {
                      const missingPrereqs = lesson.requires_lesson_ids.filter(
                        (id) => !completedLessonIds.has(id),
                      );
                      const locked = missingPrereqs.length > 0;
                      return locked ? (
                        <LockedLessonRow
                          key={lesson.id}
                          title={lesson.title}
                          missingPrereqIds={missingPrereqs}
                        />
                      ) : (
                        <Link key={lesson.id} href={`/lesson/${lesson.id}`} asChild>
                          <Button label={lesson.title} size="md" fullWidth />
                        </Link>
                      );
                    })}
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

function LockedLessonRow({
  title,
  missingPrereqIds,
}: {
  title: string;
  missingPrereqIds: string[];
}) {
  // Resolve prereq ids to titles for the unlock hint copy.
  const prereqTitles = missingPrereqIds
    .map((id) => content.lessonById(id)?.title ?? id)
    .join(", ");
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 10,
        backgroundColor: colors.bgMuted,
        paddingVertical: space.sm + 2,
        paddingHorizontal: space.lg,
        opacity: 0.7,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Text variant="body" weight="600" muted>
          🔒
        </Text>
        <Text variant="body" weight="600" muted style={{ flex: 1 }}>
          {title}
        </Text>
      </View>
      <Text variant="small" muted style={{ marginTop: 2 }}>
        Complete {prereqTitles} to unlock
      </Text>
    </View>
  );
}
