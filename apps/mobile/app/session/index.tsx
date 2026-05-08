// Session route. Polymorphic on the user's current node kind:
//   theory       → TheoryNode
//   practice     → PracticeNode (3-MCQ all-correct gate)
//   cross_branch → CrossBranchNode (3-MCQ non-blocking)
//
// On any pass / done, calls advance() and pops back to home so the
// user sees the path move forward. Phase 5 will rework home into the
// path-window UI; for Phase 4 it's still the smoke-test screen.

import { Stack, useRouter } from "expo-router";

import { CrossBranchNode } from "@/src/features/session/CrossBranchNode";
import { PracticeNode } from "@/src/features/session/PracticeNode";
import { TheoryNode } from "@/src/features/session/TheoryNode";
import { usePathStore } from "@/src/features/learning/pathStore";
import { useCurrentRuntimeNode } from "@/src/features/learning/usePath";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Session() {
  const router = useRouter();
  const node = useCurrentRuntimeNode();
  const advance = usePathStore((s) => s.advance);

  const finish = async () => {
    await advance();
    router.replace("/");
  };

  return (
    <>
      <Stack.Screen options={{ title: "Session" }} />
      <Screen scroll>
        {!node ? (
          <Card style={{ gap: space.sm }}>
            <Text variant="title">You’ve finished v1</Text>
            <Text variant="body" muted>
              Curriculum complete. Phase 6 wires the lookup browser so you can
              revisit any section.
            </Text>
            <Button label="Back" onPress={() => router.replace("/")} />
          </Card>
        ) : node.kind === "theory" ? (
          <TheoryNode section={node.section} onDone={finish} />
        ) : node.kind === "practice" ? (
          <PracticeNode section={node.section} level={node.level} onPass={finish} />
        ) : (
          <CrossBranchNode onDone={finish} />
        )}
      </Screen>
    </>
  );
}
