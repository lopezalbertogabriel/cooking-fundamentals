import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import Animated, { FadeIn, FadeInDown, SlideInRight } from "react-native-reanimated";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { colors, space } from "@/src/shared/theme";
import { content, type Concept, type HashedQuizItem } from "@/src/shared/content";
import { MCQ } from "@/src/features/lesson/MCQ";
import { recordLessonCompletion } from "@/src/features/learning/completion";
import type { MasteryFields } from "@/src/features/learning/mastery";
import { shuffle } from "@/src/features/learning/shuffle";
import { submitAttempt } from "@/src/features/learning/submit";
import { useMasteryState } from "@/src/features/learning/useMasteryState";
import { uuidv4 } from "@/src/features/learning/uuid";

// Lesson player state machine. For Milestone A: intro → theory cards
// (one per concept in lesson.concept_ids order, mastered ones filtered
// out) → quiz items (filtered + shuffled) → complete. If everything in
// the lesson is already mastered, the intro becomes an "all mastered"
// state and the quiz path is skipped.
//
// The play "plan" (which concepts to teach, which items to quiz, in
// what shuffle) is captured at Begin / Play-again click time. Mid-
// session mastery flips don't disappear items the user is currently
// working through. Replays re-evaluate the filter so just-mastered
// concepts graduate out.
//
// Each user answer fires submitAttempt fire-and-forget. Idempotent via
// the composite-PK upsert from step 5a; UI never blocks on network.

type Phase =
  | { kind: "intro" }
  | { kind: "theory"; index: number }
  | { kind: "quiz"; index: number }
  | { kind: "complete" };

type AnswerLog = {
  itemId: string;
  conceptId: string;
  correct: boolean;
};

type SessionPlan = {
  concepts: Concept[];
  items: HashedQuizItem[];
};

export default function LessonPlayer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const lesson = content.lessonById(id ?? "");
  const concepts = useMemo(() => {
    if (!lesson) return [];
    return lesson.concept_ids
      .map((cid) => content.conceptById(cid))
      .filter((c): c is NonNullable<typeof c> => c !== undefined);
  }, [lesson]);

  // Quiz items for this lesson — every item whose primary concept is
  // in the lesson's concept set, in the order they appear in the
  // bundle. The session plan further filters and shuffles these.
  const quizItems = useMemo<HashedQuizItem[]>(() => {
    if (!lesson) return [];
    const lessonConceptSet = new Set(lesson.concept_ids);
    return content.quizItems.filter((q) =>
      lessonConceptSet.has(q.primary_concept_id),
    );
  }, [lesson]);

  const { data: mastery, loading: masteryLoading } = useMasteryState();

  const [sessionId] = useState(() => uuidv4());
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [answers, setAnswers] = useState<AnswerLog[]>([]);
  const [masteryByConcept, setMasteryByConcept] = useState<Map<string, MasteryFields>>(
    () => new Map(),
  );

  // Build a play plan: filter out mastered concepts (combining DB state
  // + this session's local state) and shuffle the remaining items.
  // Re-runs only when invoked explicitly (initial load + Play again).
  const buildPlan = useCallback((): SessionPlan => {
    const masteredSet = new Set<string>();
    for (const c of concepts) {
      if (mastery.get(c.id)?.mastered_at) masteredSet.add(c.id);
    }
    for (const [cid, state] of masteryByConcept) {
      if (state.mastered_at) masteredSet.add(cid);
    }
    return {
      concepts: concepts.filter((c) => !masteredSet.has(c.id)),
      items: shuffle(quizItems.filter((q) => !masteredSet.has(q.primary_concept_id))),
    };
  }, [concepts, quizItems, mastery, masteryByConcept]);

  const [plan, setPlan] = useState<SessionPlan | null>(null);

  // Build the initial plan once mastery has loaded.
  useEffect(() => {
    if (plan === null && !masteryLoading && lesson) {
      setPlan(buildPlan());
    }
  }, [plan, masteryLoading, lesson, buildPlan]);

  if (!lesson) {
    return (
      <>
        <Stack.Screen options={{ title: "Lesson not found" }} />
        <Screen>
          <View style={{ flex: 1, justifyContent: "center", gap: space.md }}>
            <Text variant="title">Lesson not found</Text>
            <Text variant="body" muted>
              No lesson with id {id ?? "(none)"} in the bundle.
            </Text>
            <Button label="Back home" onPress={() => router.replace("/")} fullWidth />
          </View>
        </Screen>
      </>
    );
  }

  // Loading mastery / building first plan.
  if (plan === null) {
    return (
      <>
        <Stack.Screen options={{ title: lesson.title, headerBackTitle: "" }} />
        <Screen>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.md }}>
            <ActivityIndicator />
            <Text variant="body" muted>
              Loading…
            </Text>
          </View>
        </Screen>
      </>
    );
  }

  const allMastered = plan.concepts.length === 0 && plan.items.length === 0;
  const correctCount = answers.filter((a) => a.correct).length;
  const totalCount = plan.items.length;

  const onAnswer = (item: HashedQuizItem, correct: boolean, responseMs: number) => {
    setAnswers((prev) => [
      ...prev,
      { itemId: item.id, conceptId: item.primary_concept_id, correct },
    ]);
    void submitAttempt({ item, correct, responseMs, sessionId })
      .then((result) => {
        setMasteryByConcept((prev) => {
          const next = new Map(prev);
          for (const pc of result.perConcept) {
            next.set(pc.conceptId, pc.state);
          }
          return next;
        });
      })
      .catch((err) => {
        console.error("[lesson] submitAttempt failed:", err);
      });
  };

  const advanceQuiz = (currentIndex: number) => {
    if (currentIndex + 1 < plan.items.length) {
      setPhase({ kind: "quiz", index: currentIndex + 1 });
    } else {
      setPhase({ kind: "complete" });
      // Fire-and-forget completion record. Idempotent via composite-PK
      // upsert so replays never write duplicates.
      void recordLessonCompletion(lesson.id);
    }
  };

  const playAgain = () => {
    setPlan(buildPlan());
    setAnswers([]);
    setPhase({ kind: "intro" });
  };

  return (
    <>
      <Stack.Screen options={{ title: lesson.title, headerBackTitle: "" }} />
      <Screen scroll>
        {phase.kind === "intro" && allMastered ? (
          <Animated.View entering={FadeIn.duration(300)} style={{ gap: space.lg }}>
            <Text variant="h2">{lesson.title}</Text>
            <Card bordered={false} style={{ backgroundColor: "#ecfdf5" }}>
              <Text variant="title" style={{ color: colors.success }}>
                Mastered
              </Text>
              <Text variant="body" muted style={{ marginTop: space.xs }}>
                You’ve mastered every concept in this lesson. They’ll come
                back for review later as your memory fades — that’s how
                the spacing works.
              </Text>
            </Card>
            <Button
              label="Back home"
              size="lg"
              fullWidth
              onPress={() => router.replace("/")}
            />
          </Animated.View>
        ) : null}

        {phase.kind === "intro" && !allMastered ? (
          <Animated.View entering={FadeIn.duration(300)} style={{ gap: space.lg }}>
            <Text variant="h2">{lesson.title}</Text>
            <Text variant="body">{lesson.intro}</Text>
            <Text variant="small" muted>
              {plan.concepts.length} idea{plan.concepts.length === 1 ? "" : "s"} to cover ·{" "}
              {plan.items.length} quick question{plan.items.length === 1 ? "" : "s"}
              {plan.concepts.length < concepts.length
                ? ` · ${concepts.length - plan.concepts.length} already mastered (skipped)`
                : ""}
            </Text>
            <Button
              label="Begin"
              size="lg"
              fullWidth
              onPress={() => setPhase({ kind: "theory", index: 0 })}
            />
          </Animated.View>
        ) : null}

        {phase.kind === "theory" && plan.concepts[phase.index] ? (
          <Animated.View
            key={`theory-${phase.index}`}
            entering={SlideInRight.duration(280)}
            style={{ gap: space.lg }}
          >
            <Text variant="small" muted>
              Idea {phase.index + 1} of {plan.concepts.length}
            </Text>
            <Text variant="h2">{plan.concepts[phase.index].title}</Text>
            <Text variant="body">{plan.concepts[phase.index].summary}</Text>
            <Button
              label={phase.index + 1 < plan.concepts.length ? "Next" : "Start the quiz"}
              size="lg"
              fullWidth
              onPress={() => {
                if (phase.index + 1 < plan.concepts.length) {
                  setPhase({ kind: "theory", index: phase.index + 1 });
                } else {
                  setPhase({ kind: "quiz", index: 0 });
                }
              }}
            />
          </Animated.View>
        ) : null}

        {phase.kind === "quiz" && plan.items[phase.index] ? (
          <Animated.View
            key={`quiz-${phase.index}`}
            entering={SlideInRight.duration(280)}
            style={{ gap: space.lg }}
          >
            <Text variant="small" muted>
              Question {phase.index + 1} of {plan.items.length}
            </Text>
            <MCQ
              key={plan.items[phase.index].id}
              item={plan.items[phase.index]}
              itemIndex={phase.index}
              onAnswer={(correct, responseMs) =>
                onAnswer(plan.items[phase.index], correct, responseMs)
              }
              onContinue={() => advanceQuiz(phase.index)}
            />
          </Animated.View>
        ) : null}

        {phase.kind === "complete" ? (
          <View style={{ gap: space.lg }}>
            <Animated.View entering={FadeInDown.duration(400)}>
              <Text variant="h2">Lesson complete</Text>
            </Animated.View>
            <Animated.View entering={FadeInDown.duration(400).delay(120)}>
              <Card>
                <Text variant="title">
                  {correctCount} / {totalCount} correct
                </Text>
                <Text variant="body" muted style={{ marginTop: space.xs }}>
                  {correctCount === totalCount
                    ? "Perfect run."
                    : correctCount >= Math.ceil(totalCount * 0.7)
                      ? "Solid. Keep going."
                      : "Worth another pass — the explanations have you covered."}
                </Text>
              </Card>
            </Animated.View>

            <View style={{ gap: space.sm }}>
              <Animated.View entering={FadeInDown.duration(400).delay(240)}>
                <Text variant="title">What you’ve mastered</Text>
              </Animated.View>
              {plan.concepts.map((c, idx) => {
                const state = masteryByConcept.get(c.id);
                const mastered = state?.mastered_at !== null && state?.mastered_at !== undefined;
                const streak = state?.correct_streak ?? 0;
                return (
                  <Animated.View
                    key={c.id}
                    entering={FadeInDown.duration(380).delay(320 + idx * 90)}
                  >
                    <Card>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.md }}>
                        <View style={{ flex: 1 }}>
                          <Text variant="body" weight="600">
                            {c.title}
                          </Text>
                          <Text variant="small" muted style={{ marginTop: 2 }}>
                            {mastered
                              ? "Mastered"
                              : streak > 0
                                ? `Streak ${streak} — keep going`
                                : "Not yet mastered"}
                          </Text>
                        </View>
                        <Text
                          variant="title"
                          style={{ color: mastered ? colors.success : colors.fgMuted }}
                        >
                          {mastered ? "✓" : "·"}
                        </Text>
                      </View>
                    </Card>
                  </Animated.View>
                );
              })}
            </View>

            <Button
              label="Back home"
              size="lg"
              fullWidth
              onPress={() => router.replace("/")}
            />
            <Button label="Play again" variant="secondary" fullWidth onPress={playAgain} />
          </View>
        ) : null}
      </Screen>
    </>
  );
}
