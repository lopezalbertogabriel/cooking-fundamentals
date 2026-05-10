// Primary CTA on the home screen. The brainstorm explicitly forbids
// labelling this with the node kind (no "Practice", "Review", "Check"
// framing words) — the next thing is just the next thing. We show
// the section title as the subtitle so the user knows what they're
// about to step into.
//
// When the curriculum is complete, the card swaps to a quiet "Done
// for now" message with no Continue button.

import { useRouter } from "expo-router";
import { View } from "react-native";

import { useCurrentRuntimeNode } from "@/src/features/learning/usePath";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export function ContinueCard() {
  const router = useRouter();
  const current = useCurrentRuntimeNode();

  if (current === null) {
    return (
      <Card style={{ gap: space.sm }}>
        <Text variant="title">Done for now</Text>
        <Text variant="body" muted>
          Open the lookup to revisit any section you’ve already worked through.
        </Text>
      </Card>
    );
  }

  const subtitle = subtitleFor(current);

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text variant="small" muted>
          Up next
        </Text>
        <Text variant="title">{subtitle}</Text>
      </View>
      <Button label="Continue" size="lg" fullWidth onPress={() => router.push("/session")} />
    </Card>
  );
}

function subtitleFor(node: NonNullable<ReturnType<typeof useCurrentRuntimeNode>>): string {
  // No "Practice" / "Theory" / "Recap" prefix — the brainstorm calls
  // for the title alone. The path window above already shows the kind
  // glyph; the CTA shouldn't repeat the framing word.
  if (node.kind === "cross_branch") return "Quick recap";
  return node.section.title;
}
