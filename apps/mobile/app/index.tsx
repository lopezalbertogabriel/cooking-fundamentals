// Phase 3 debug home — exposes the path engine via a "pretend pass"
// button so you can walk the curriculum without a renderer. Real
// path-window UI lands in Phase 5 (after the renderer in Phase 4).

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
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";
  const sections = useAllSections();
  const current = useCurrentRuntimeNode();
  const mastered = useMasteredSections();
  const advance = usePathStore((s) => s.advance);
  const lastError = usePathStore((s) => s.lastError);

  return (
    <Screen scroll>
      <View style={{ alignItems: "center", gap: space.xs, marginBottom: space.xl }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Phase 3 debug
        </Text>
      </View>

      <Card style={{ gap: space.sm }}>
        <Text variant="title">Current node</Text>
        {current ? <CurrentNodeBody current={current} /> : <Text variant="body" muted>Curriculum complete (or no path state)</Text>}
      </Card>

      <Card style={{ gap: space.sm, marginTop: space.md }}>
        <Text variant="title">Mastered sections</Text>
        <Text variant="body">
          {mastered.size} / {sections.length}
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
        <Button label="Pretend I passed this node" onPress={advance} disabled={!current} />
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
  current: ReturnType<typeof useCurrentRuntimeNode>;
}) {
  if (!current) return null;

  if (current.kind === "theory") {
    return (
      <>
        <Text variant="body">Theory: {current.section.title}</Text>
        <Text variant="small" muted>
          id: {current.id}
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
          id: {current.id}
          {current.isLastInSection ? " · last in section" : ""}
        </Text>
      </>
    );
  }

  return (
    <>
      <Text variant="body">Cross-branch recap</Text>
      <Text variant="small" muted>
        id: {current.id} · after {current.afterSectionId}
      </Text>
    </>
  );
}
