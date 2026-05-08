// Liven-style progressive reveal of a section's body_blocks. Block 1
// is visible on mount; "Read more" appends block 2 below in the
// scroll view, then 3, etc. Prior blocks remain visible — the learner
// can scroll up to re-read. After all blocks are revealed, the button
// changes to "Done" and tapping it advances the path.
//
// Phase 4 keeps animation minimal — a fade-in on each new block.
// Reward animations belong to Phase 7's celebration system.

import { useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";
import type { Section } from "@/src/shared/content/types";

type Props = {
  section: Section;
  onDone: () => void;
};

export function TheoryNode({ section, onDone }: Props) {
  const blocks = section.body_blocks;
  const [revealedCount, setRevealedCount] = useState(1);
  const allRevealed = revealedCount >= blocks.length;

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ marginBottom: space.sm }}>
        <Text variant="h2">{section.title}</Text>
      </View>

      {blocks.slice(0, revealedCount).map((block, idx) => (
        <Animated.View
          key={idx}
          // First block renders without animation (it was already
          // visible on mount); subsequent reveals fade in.
          entering={idx === 0 ? undefined : FadeIn.duration(250)}
        >
          <Card style={{ gap: space.sm }}>
            <Text variant="title">{block.title}</Text>
            <Text variant="body">{block.body}</Text>
          </Card>
        </Animated.View>
      ))}

      <Button
        label={allRevealed ? "Done reading" : "Read more"}
        onPress={() => {
          if (allRevealed) onDone();
          else setRevealedCount((n) => n + 1);
        }}
        fullWidth
      />
    </View>
  );
}
