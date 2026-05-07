// Phase 0 placeholder — the section-shaped path UI lands in Phase 5.
// See docs/plans/2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md.

import { View } from "react-native";

import { useAuth } from "@/src/features/auth/AuthContext";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Index() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email ?? "";

  return (
    <Screen scroll>
      <View style={{ alignItems: "center", gap: space.xs, marginBottom: space.xl }}>
        <Text variant="h1">Cooking Fundamentals</Text>
        <Text variant="body" muted>
          Redesign in progress
        </Text>
      </View>

      <Card style={{ gap: space.sm }}>
        <Text variant="title">Phase 0 landed</Text>
        <Text variant="body">
          The concept/lesson schema is gone. Section-shaped curriculum + DB-backed
          content + the linear path UI ship across the next phases.
        </Text>
        <Text variant="body" muted>
          Signed in as {email}
        </Text>
      </Card>

      <View style={{ marginTop: space.xl, alignItems: "center" }}>
        <Button label="Sign out" variant="ghost" onPress={signOut} />
      </View>
    </Screen>
  );
}
