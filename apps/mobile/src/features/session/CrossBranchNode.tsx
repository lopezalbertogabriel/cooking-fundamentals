// Cross-branch ◆ recap: 3 questions drawn from past mastered sections.
// Non-blocking — the user advances regardless of correctness. Acts as
// a recall reminder, not a gate.
//
// Question selection: every question whose section_id is in the user's
// mastered set, shuffled, first 3. Levels are mixed (no per-level
// targeting in v1 — the recap is meant to be varied).

import { useMemo, useState } from "react";
import { View } from "react-native";

import { useMasteredSections } from "@/src/features/learning/usePath";
import { uuidv4 } from "@/src/features/learning/uuid";
import { shuffle } from "@/src/features/learning/shuffle";
import { useContentStore } from "@/src/shared/content/store";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, space } from "@/src/shared/theme";
import type { Question } from "@/src/shared/content/types";

import { MCQ } from "./MCQ";
import { submitAttempt } from "./submit";

const BATCH_SIZE = 3;

type Props = {
  onDone: () => void;
};

type Result = { question: Question; correct: boolean };

type Phase =
  | { kind: "answering"; index: number; results: Result[] }
  | { kind: "summary"; results: Result[] };

export function CrossBranchNode({ onDone }: Props) {
  const allQuestions = useContentStore((s) => s.questions);
  const mastered = useMasteredSections();

  // Stable refs from both stores → useMemo gives us a stable filtered
  // array without selector-level memoization tricks.
  const { batch, attemptId, sessionId } = useMemo(() => {
    const eligible = allQuestions.filter((q) => mastered.has(q.section_id));
    return {
      batch: shuffle(eligible).slice(0, BATCH_SIZE),
      attemptId: uuidv4(),
      sessionId: uuidv4(),
    };
  }, [allQuestions, mastered]);

  const [phase, setPhase] = useState<Phase>({
    kind: "answering",
    index: 0,
    results: [],
  });

  // No mastered content yet — shouldn't happen in practice (cross-branch
  // only fires after 2 mastered sections), but render a graceful skip.
  if (batch.length === 0) {
    return (
      <View style={{ gap: space.lg }}>
        <Card style={{ gap: space.sm }}>
          <Text variant="title">Quick recap</Text>
          <Text variant="body" muted>
            Nothing to recap yet. Moving on.
          </Text>
        </Card>
        <Button label="Continue" onPress={onDone} fullWidth />
      </View>
    );
  }

  if (phase.kind === "answering") {
    const question = batch[phase.index];
    return (
      <View style={{ gap: space.lg }}>
        <Text variant="small" muted>
          Quick recap · question {phase.index + 1} of {batch.length}
        </Text>
        <MCQ
          key={`${attemptId}-${phase.index}`}
          question={question}
          onContinue={({ correct }) => {
            // Cross-branch attempts don't belong to a single section —
            // submit with sectionId: null so the row reflects that.
            void submitAttempt({
              attemptId,
              question,
              sectionId: null,
              correct,
              sessionId,
            });
            const nextResults = [...phase.results, { question, correct }];
            const nextIndex = phase.index + 1;
            if (nextIndex < batch.length) {
              setPhase({ kind: "answering", index: nextIndex, results: nextResults });
            } else {
              setPhase({ kind: "summary", results: nextResults });
            }
          }}
        />
      </View>
    );
  }

  // summary — non-blocking; user always continues.
  const correctCount = phase.results.filter((r) => r.correct).length;
  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.sm }}>
        <Text variant="title">Recap done</Text>
        <Text variant="body">
          {correctCount} of {phase.results.length} right. Whatever you missed
          stays in the question pool — you’ll see it again later.
        </Text>
      </Card>

      {phase.results
        .filter((r) => !r.correct)
        .map((r) => (
          <Card key={r.question.id} style={{ gap: space.xs, backgroundColor: colors.bgMuted, borderWidth: 0 }}>
            <Text variant="body" weight="600">
              {r.question.stem}
            </Text>
            <Text variant="small" muted>
              Correct: {r.question.options[r.question.correct_index]}
            </Text>
          </Card>
        ))}

      <Button label="Continue" onPress={onDone} fullWidth />
    </View>
  );
}
