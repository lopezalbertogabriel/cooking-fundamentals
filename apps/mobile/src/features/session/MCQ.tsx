// Single-question display. Manages its own selected/submitted state,
// reports the result back to the parent through onContinue once the
// learner is done reading the explanation.
//
// Phase 4 visuals are deliberately plain — green/red tint on submit,
// the correct answer highlighted, an explanation card. Phase 7 adds
// celebrations. Don't add motion here that the reward system will own.

import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";
import type { Question } from "@/src/shared/content/types";

type Props = {
  question: Question;
  // Fired once the learner taps Continue after reviewing the
  // explanation. The parent advances the batch; per-question state
  // (which option was tapped, whether it was correct) lives here.
  onContinue: (result: { correct: boolean; selectedIndex: number }) => void;
};

export function MCQ({ question, onContinue }: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const correct = submitted && selectedIndex === question.correct_index;

  return (
    <View style={{ gap: space.lg }}>
      <Text variant="title">{question.stem}</Text>

      <View style={{ gap: space.sm }}>
        {question.options.map((option, idx) => {
          const isSelected = selectedIndex === idx;
          const isCorrect = idx === question.correct_index;

          // Color logic: pre-submit = highlight the selection.
          // Post-submit = show the correct answer green; if the user
          // picked wrong, also tint their pick red.
          let borderColor: string = colors.border;
          let backgroundColor: string = colors.bg;
          if (!submitted && isSelected) {
            borderColor = colors.primary;
            backgroundColor = colors.bgMuted;
          } else if (submitted) {
            if (isCorrect) {
              borderColor = colors.success;
              backgroundColor = "#ecfdf5";
            } else if (isSelected) {
              borderColor = colors.danger;
              backgroundColor = "#fef2f2";
            }
          }

          return (
            <Pressable
              key={idx}
              onPress={() => !submitted && setSelectedIndex(idx)}
              disabled={submitted}
              accessibilityRole="button"
              style={{
                borderWidth: 2,
                borderColor,
                backgroundColor,
                borderRadius: radius.md,
                padding: space.md,
              }}
            >
              <Text variant="body">{option}</Text>
            </Pressable>
          );
        })}
      </View>

      {submitted ? (
        <Card style={{ gap: space.xs, backgroundColor: colors.bgMuted, borderWidth: 0 }}>
          <Text variant="body" weight="600" style={{ color: correct ? colors.success : colors.danger }}>
            {correct ? "Correct" : "Not quite"}
          </Text>
          <Text variant="body">{question.explanation}</Text>
        </Card>
      ) : null}

      {!submitted ? (
        <Button
          label="Submit"
          onPress={() => setSubmitted(true)}
          disabled={selectedIndex === null}
          fullWidth
        />
      ) : (
        <Button
          label="Continue"
          onPress={() => onContinue({ correct, selectedIndex: selectedIndex ?? -1 })}
          fullWidth
        />
      )}
    </View>
  );
}
