// Phase 4 home — Continue button routes into /session, which renders
// the right node kind. Still a debug-style layout (current node info +
// mastered count); Phase 5 replaces this with the proper path window
// + Continue card.

import { useRouter } from "expo-router";
import { View } from "react-native";

import { useAuth } from "@/src/features/auth/AuthContext";
import {
  useCurrentRuntimeNode,
  useMasteredSections,
} from "@/src/features/learning/usePath";
import { usePathStore } from "@/src/features/learning/pathStore";
import { useAllSections } from "@/src/shared/content/hooks";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Index() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";
  const sections = useAllSections();
  const current = useCurrentRuntimeNode();
  const mastered = useMasteredSections();
  const lastError = usePathStore((s) => s.lastError);

  const isComplete = current === null;

  return (
    <Screen scroll>
      <View style={{ alignItems: "center", gap: space.xs, marginBottom: space.xl }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Phase 4 — playable loop
        </Text>
      </View>

      <Card style={{ gap: space.sm }}>
        <Text variant="title">{isComplete ? "Curriculum complete" : "Next up"}</Text>
        {current ? <CurrentNodeBody current={current} /> : (
          <Text variant="body" muted>
            You’ve finished every section in v1.
          </Text>
        )}
      </Card>

      <Card style={{ gap: space.sm, marginTop: space.md }}>
        <Text variant="title">Progress</Text>
        <Text variant="body">
          {mastered.size} / {sections.length} sections mastered
        </Text>
        {mastered.size > 0 ? (
          <Text variant="small" muted>
            {[...mastered].join(", ")}
          </Text>
        ) : null}
      </Card>

      {lastError ? (
        <Card style={{ gap: space.sm, marginTop: space.md }}>
          <Text variant="title">Last sync error</Text>
          <Text variant="small" muted>
            {lastError}
          </Text>
        </Card>
      ) : null}

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        {!isComplete ? (
          <Button
            label="Continue"
            size="lg"
            fullWidth
            onPress={() => router.push("/session")}
          />
        ) : null}
        <Button label="Sign out" variant="ghost" onPress={signOut} />
      </View>

      <Text variant="small" muted style={{ marginTop: space.xl, textAlign: "center" }}>
        Signed in as {email}
      </Text>
    </Screen>
  );
}

function CurrentNodeBody({
  current,
}: {
  current: NonNullable<ReturnType<typeof useCurrentRuntimeNode>>;
}) {
  if (current.kind === "theory") {
    return (
      <>
        <Text variant="body">Theory: {current.section.title}</Text>
        <Text variant="small" muted>
          Read through the theory to unlock practice.
        </Text>
      </>
    );
  }

  if (current.kind === "practice") {
    return (
      <>
        <Text variant="body">
          Practice L{current.level}: {current.section.title}
        </Text>
        <Text variant="small" muted>
          Three questions, all correct to advance.
          {current.isLastInSection ? " Last node before the section is mastered." : ""}
        </Text>
      </>
    );
  }

  return (
    <>
      <Text variant="body">Quick recap</Text>
      <Text variant="small" muted>
        Three questions mixing what you’ve already learned. Non-blocking.
      </Text>
    </>
  );
}
