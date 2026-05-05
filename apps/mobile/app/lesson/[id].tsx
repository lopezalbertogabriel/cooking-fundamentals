import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";
import { content, type HashedQuizItem } from "@/src/shared/content";
import { MCQ } from "@/src/features/lesson/MCQ";
import { submitAttempt } from "@/src/features/learning/submit";
import { uuidv4 } from "@/src/features/learning/uuid";

// Lesson player state machine. For Milestone A: intro → theory cards
// (one per concept in lesson.concept_ids order) → quiz items (in array
// order — smart selection lands in step 5c) → complete.
//
// Each user answer fires submitAttempt fire-and-forget. submitAttempt is
// idempotent via composite-PK upsert in step 5a, so retries are safe.
// We don't await it in the UI: the lesson loop should never block on
// network. Errors are logged for debugging; queueing for retry lands
// when persistence is built out post-Milestone-A.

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

  // Quiz items for this lesson: every item whose primary concept is in
  // the lesson's concept set, in the order they appear in the bundle.
  // Step 5c will replace this with a planner that mixes new and review
  // items based on user_concept_state.
  const quizItems = useMemo<HashedQuizItem[]>(() => {
    if (!lesson) return [];
    const lessonConceptSet = new Set(lesson.concept_ids);
    return content.quizItems.filter((q) =>
      lessonConceptSet.has(q.primary_concept_id),
    );
  }, [lesson]);

  // Generate one session id per lesson play. Multiple plays = multiple
  // sessions (which the mastery rule wants — distinct-sessions counter).
  const [sessionId] = useState(() => uuidv4());
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [answers, setAnswers] = useState<AnswerLog[]>([]);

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

  const correctCount = answers.filter((a) => a.correct).length;
  const totalCount = quizItems.length;

  const onAnswer = (item: HashedQuizItem, correct: boolean, responseMs: number) => {
    setAnswers((prev) => [
      ...prev,
      { itemId: item.id, conceptId: item.primary_concept_id, correct },
    ]);
    void submitAttempt({ item, correct, responseMs, sessionId }).catch((err) => {
      console.error("[lesson] submitAttempt failed:", err);
    });
  };

  const advanceQuiz = (currentIndex: number) => {
    if (currentIndex + 1 < quizItems.length) {
      setPhase({ kind: "quiz", index: currentIndex + 1 });
    } else {
      setPhase({ kind: "complete" });
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: lesson.title, headerBackTitle: "" }} />
      <Screen scroll>
        {phase.kind === "intro" ? (
          <View style={{ gap: space.lg }}>
            <Text variant="h2">{lesson.title}</Text>
            <Text variant="body">{lesson.intro}</Text>
            <Text variant="small" muted>
              {concepts.length} ideas to cover · {quizItems.length} quick questions
            </Text>
            <Button
              label="Begin"
              size="lg"
              fullWidth
              onPress={() => setPhase({ kind: "theory", index: 0 })}
            />
          </View>
        ) : null}

        {phase.kind === "theory" ? (
          <View style={{ gap: space.lg }}>
            <Text variant="small" muted>
              Idea {phase.index + 1} of {concepts.length}
            </Text>
            <Text variant="h2">{concepts[phase.index]?.title}</Text>
            <Text variant="body">{concepts[phase.index]?.summary}</Text>
            <Button
              label={phase.index + 1 < concepts.length ? "Next" : "Start the quiz"}
              size="lg"
              fullWidth
              onPress={() => {
                if (phase.index + 1 < concepts.length) {
                  setPhase({ kind: "theory", index: phase.index + 1 });
                } else {
                  setPhase({ kind: "quiz", index: 0 });
                }
              }}
            />
          </View>
        ) : null}

        {phase.kind === "quiz" && quizItems[phase.index] ? (
          <View style={{ gap: space.lg }}>
            <Text variant="small" muted>
              Question {phase.index + 1} of {quizItems.length}
            </Text>
            <MCQ
              key={quizItems[phase.index].id}
              item={quizItems[phase.index]}
              itemIndex={phase.index}
              onAnswer={(correct, responseMs) =>
                onAnswer(quizItems[phase.index], correct, responseMs)
              }
              onContinue={() => advanceQuiz(phase.index)}
            />
          </View>
        ) : null}

        {phase.kind === "complete" ? (
          <View style={{ gap: space.lg }}>
            <Text variant="h2">Lesson complete</Text>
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
            <Button
              label="Back home"
              size="lg"
              fullWidth
              onPress={() => router.replace("/")}
            />
            <Button
              label="Play again"
              variant="secondary"
              fullWidth
              onPress={() => {
                setAnswers([]);
                setPhase({ kind: "intro" });
              }}
            />
          </View>
        ) : null}
      </Screen>
    </>
  );
}
