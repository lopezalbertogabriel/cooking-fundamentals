// 3-MCQ batch with all-correct gate.
//
// Flow:
//   pulled — three questions selected from the (section, level) pool
//   q0     — answer + explanation + Continue
//   q1     — same
//   q2     — same
//   end    — if all 3 correct: success → onPass()
//            if any wrong:    fail screen with missed Qs → "Try again"
//                             re-shuffles from the same pool (memorization
//                             tolerated for v1 if pool is thin).
//
// Each batch gets a fresh attempt_id, so retries log distinct rows in
// review_log. Per-question writes are fire-and-forget; the path
// advance is gated on local result.

import { useMemo, useState } from "react";
import { View } from "react-native";

import { uuidv4 } from "@/src/features/learning/uuid";
import { shuffle } from "@/src/features/learning/shuffle";
import { useQuestionsForLevel } from "@/src/shared/content/hooks";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, space } from "@/src/shared/theme";
import type { CognitiveLevel, Question, Section } from "@/src/shared/content/types";

import { MCQ } from "./MCQ";
import { submitAttempt } from "./submit";

const BATCH_SIZE = 3;

type Props = {
  section: Section;
  level: CognitiveLevel;
  onPass: () => void;
};

type Result = { question: Question; correct: boolean };

type Phase =
  | { kind: "answering"; index: number; results: Result[] }
  | { kind: "fail"; results: Result[] }
  | { kind: "pass" };

export function PracticeNode({ section, level, onPass }: Props) {
  const pool = useQuestionsForLevel(section.id, level);

  // Each attempt rebuilds the batch (shuffle + slice). Re-trying after
  // a fail bumps the attempt counter, which forces `useMemo` to
  // recompute and re-shuffle the pool.
  const [attemptCount, setAttemptCount] = useState(0);
  const [phase, setPhase] = useState<Phase>({
    kind: "answering",
    index: 0,
    results: [],
  });

  const { batch, attemptId, sessionId } = useMemo(() => {
    return {
      batch: shuffle(pool).slice(0, BATCH_SIZE),
      attemptId: uuidv4(),
      sessionId: uuidv4(),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.id, level, attemptCount, pool.length]);

  // Pool empty / smaller than 1 — content bug; render a placeholder
  // and bail. Validator should have caught this at seed time.
  if (batch.length === 0) {
    return (
      <View style={{ gap: space.lg }}>
        <Card style={{ gap: space.sm }}>
          <Text variant="title">No questions available</Text>
          <Text variant="body" muted>
            This practice node has no questions in the pool. Skipping ahead.
          </Text>
        </Card>
        <Button label="Continue" onPress={onPass} fullWidth />
      </View>
    );
  }

  if (phase.kind === "answering") {
    const question = batch[phase.index];
    return (
      <View style={{ gap: space.lg }}>
        <Text variant="small" muted>
          {section.title} · L{level} · question {phase.index + 1} of {batch.length}
        </Text>
        <MCQ
          // Key on attempt + index so internal state resets between
          // questions and between retries.
          key={`${attemptId}-${phase.index}`}
          question={question}
          onContinue={({ correct }) => {
            void submitAttempt({
              attemptId,
              question,
              sectionId: section.id,
              correct,
              sessionId,
            });
            const nextResults = [...phase.results, { question, correct }];
            const nextIndex = phase.index + 1;
            if (nextIndex < batch.length) {
              setPhase({ kind: "answering", index: nextIndex, results: nextResults });
            } else {
              const allCorrect = nextResults.every((r) => r.correct);
              setPhase(allCorrect ? { kind: "pass" } : { kind: "fail", results: nextResults });
            }
          }}
        />
      </View>
    );
  }

  if (phase.kind === "fail") {
    const missed = phase.results.filter((r) => !r.correct);
    return (
      <View style={{ gap: space.lg }}>
        <Card style={{ gap: space.sm }}>
          <Text variant="title" style={{ color: colors.danger }}>
            Not quite
          </Text>
          <Text variant="body">
            {missed.length} of {batch.length} missed. Take a look, then give it another go.
          </Text>
        </Card>
        {missed.map((r) => (
          <Card key={r.question.id} style={{ gap: space.xs, backgroundColor: colors.bgMuted, borderWidth: 0 }}>
            <Text variant="body" weight="600">
              {r.question.stem}
            </Text>
            <Text variant="small" muted>
              Correct: {r.question.options[r.question.correct_index]}
            </Text>
            <Text variant="small">{r.question.explanation}</Text>
          </Card>
        ))}
        <Button
          label="Try again"
          onPress={() => {
            setAttemptCount((n) => n + 1);
            setPhase({ kind: "answering", index: 0, results: [] });
          }}
          fullWidth
        />
      </View>
    );
  }

  // pass
  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.sm }}>
        <Text variant="title" style={{ color: colors.success }}>
          Nice
        </Text>
        <Text variant="body">All {batch.length} correct. Moving on.</Text>
      </Card>
      <Button label="Continue" onPress={onPass} fullWidth />
    </View>
  );
}
