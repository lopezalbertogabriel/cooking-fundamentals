// Phase 2 smoke-test home — confirms the fetch + cache pipeline
// surfaces seeded content end-to-end. The real path-window UI lands
// in Phase 5.

import { View } from "react-native";

import { useAuth } from "@/src/features/auth/AuthContext";
import { useAllSections, useQuestionsForLevel } from "@/src/shared/content/hooks";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Index() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";
  const sections = useAllSections();
  const firstSection = sections[0];
  const firstL1Questions = useQuestionsForLevel(firstSection?.id ?? "", 1);
  const firstQuestion = firstL1Questions[0];

  return (
    <Screen scroll>
      <View style={{ alignItems: "center", gap: space.xs, marginBottom: space.xl }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Phase 2 smoke test
        </Text>
      </View>

      <Card style={{ gap: space.sm }}>
        <Text variant="title">Curriculum loaded</Text>
        <Text variant="body">
          {sections.length} section{sections.length === 1 ? "" : "s"} fetched from
          Supabase. Subsequent launches will hydrate from AsyncStorage cache instantly.
        </Text>
        {firstSection ? (
          <Text variant="body" muted>
            First section: {firstSection.title}
          </Text>
        ) : null}
        {firstQuestion ? (
          <Text variant="small" muted>
            First L1 question: {firstQuestion.stem}
          </Text>
        ) : null}
      </Card>

      <Card style={{ gap: space.sm, marginTop: space.md }}>
        <Text variant="title">Signed in</Text>
        <Text variant="body" muted>
          {email}
        </Text>
      </Card>

      <View style={{ marginTop: space.xl, alignItems: "center" }}>
        <Button label="Sign out" variant="ghost" onPress={signOut} />
      </View>
    </Screen>
  );
}
