import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";
import type { McqItem } from "@/src/shared/content";
import { shuffleIndices } from "@/src/features/learning/shuffle";

// Self-contained MCQ component. Two states:
//   answering — options are tappable, no feedback
//   feedback  — selected option is highlighted (green if correct, red if
//               wrong), correct option is highlighted green, explanation
//               shown, "Continue" button advances
//
// Option positions are shuffled on each item mount so the user can't
// memorise correct answers by position. Resets when itemIndex changes.

export type MCQProps = {
  item: McqItem;
  /** Called once per item, the moment the user first taps an option. */
  onAnswer: (correct: boolean, responseMs: number) => void;
  /** Called when the user taps Continue from the feedback state. */
  onContinue: () => void;
  /**
   * Index in the lesson's quiz sequence. Resets the component state
   * when this changes (new question = fresh start time + cleared
   * selection + reshuffled options).
   */
  itemIndex: number;
};

export function MCQ({ item, onAnswer, onContinue, itemIndex }: MCQProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  // Permutation of [0..n-1] mapping displayed-position -> original-index.
  const [optionOrder, setOptionOrder] = useState<number[]>(() =>
    shuffleIndices(item.options.length),
  );

  // When itemIndex changes (parent advanced), force fresh state +
  // reshuffle. Using state-derivation; simpler than refs for this scale.
  const [knownIndex, setKnownIndex] = useState(itemIndex);
  if (knownIndex !== itemIndex) {
    setKnownIndex(itemIndex);
    setSelected(null);
    setStartedAt(Date.now());
    setOptionOrder(shuffleIndices(item.options.length));
  }

  const showFeedback = selected !== null;
  // `selected` stores the *original* option index, so we compare directly
  // to item.correct_index regardless of display order.
  const userIsCorrect = selected === item.correct_index;

  const onPick = (originalIndex: number) => {
    if (showFeedback) return; // ignore taps after answering
    const responseMs = Date.now() - startedAt;
    setSelected(originalIndex);
    onAnswer(originalIndex === item.correct_index, responseMs);
  };

  return (
    <View style={{ gap: space.lg }}>
      <Text variant="title">{item.stem}</Text>

      <View style={{ gap: space.sm }}>
        {optionOrder.map((originalIndex) => {
          const option = item.options[originalIndex];
          const isSelected = selected === originalIndex;
          const isCorrectOption = originalIndex === item.correct_index;

          let borderColor: string = colors.border;
          let background: string = colors.bg;
          if (showFeedback) {
            if (isCorrectOption) {
              borderColor = colors.success;
              background = "#ecfdf5"; // soft green tint
            } else if (isSelected) {
              borderColor = colors.danger;
              background = "#fef2f2"; // soft red tint
            }
          } else if (isSelected) {
            borderColor = colors.primary;
          }

          return (
            <Pressable
              key={originalIndex}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: showFeedback }}
              disabled={showFeedback}
              onPress={() => onPick(originalIndex)}
              style={{
                borderWidth: 2,
                borderColor,
                backgroundColor: background,
                borderRadius: radius.md,
                paddingVertical: space.md,
                paddingHorizontal: space.lg,
              }}
            >
              <Text variant="body">{option}</Text>
            </Pressable>
          );
        })}
      </View>

      {showFeedback ? (
        <Card
          bordered={false}
          style={{ backgroundColor: userIsCorrect ? "#ecfdf5" : "#fef2f2" }}
        >
          <Text
            variant="title"
            style={{ color: userIsCorrect ? colors.success : colors.danger, marginBottom: space.xs }}
          >
            {userIsCorrect ? "Correct" : "Not quite"}
          </Text>
          <Text variant="body">{item.explanation}</Text>
        </Card>
      ) : null}

      {showFeedback ? (
        <Button label="Continue" onPress={onContinue} fullWidth size="lg" />
      ) : null}
    </View>
  );
}
