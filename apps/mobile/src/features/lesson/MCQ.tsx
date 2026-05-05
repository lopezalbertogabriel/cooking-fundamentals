import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";
import type { McqItem } from "@/src/shared/content";

// Self-contained MCQ component. Two states:
//   answering — options are tappable, no feedback
//   feedback  — selected option is highlighted (green if correct, red if
//               wrong), correct option is highlighted green, explanation
//               shown, "Continue" button advances
//
// Calls onAnswer(correct, responseMs) once when the user first taps an
// option. Calls onContinue when the user taps Continue after seeing the
// feedback. The parent owns navigation between items.

export type MCQProps = {
  item: McqItem;
  /** Called once per item, the moment the user first taps an option. */
  onAnswer: (correct: boolean, responseMs: number) => void;
  /** Called when the user taps Continue from the feedback state. */
  onContinue: () => void;
  /**
   * Index in the lesson's quiz sequence. Resets the component state
   * when this changes (new question = fresh start time + cleared
   * selection).
   */
  itemIndex: number;
};

export function MCQ({ item, onAnswer, onContinue, itemIndex }: MCQProps) {
  // Reset internal state when the item changes via key on parent. We
  // also reset internally as a safety net.
  const [selected, setSelected] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  // When itemIndex changes (parent advanced), force fresh state.
  // Using state-derivation; simpler than refs for this scale.
  const [knownIndex, setKnownIndex] = useState(itemIndex);
  if (knownIndex !== itemIndex) {
    setKnownIndex(itemIndex);
    setSelected(null);
    setStartedAt(Date.now());
  }

  const showFeedback = selected !== null;
  const userIsCorrect = selected === item.correct_index;

  const onPick = (index: number) => {
    if (showFeedback) return; // ignore taps after answering
    const responseMs = Date.now() - startedAt;
    setSelected(index);
    onAnswer(index === item.correct_index, responseMs);
  };

  return (
    <View style={{ gap: space.lg }}>
      <Text variant="title">{item.stem}</Text>

      <View style={{ gap: space.sm }}>
        {item.options.map((option, index) => {
          const isSelected = selected === index;
          const isCorrectOption = index === item.correct_index;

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
              key={index}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: showFeedback }}
              disabled={showFeedback}
              onPress={() => onPick(index)}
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
