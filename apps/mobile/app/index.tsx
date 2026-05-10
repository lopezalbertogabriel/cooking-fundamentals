// Home screen — Phase 5 layout:
//   ┌────────────────────────────┐
//   │              [Lookup]      │  top-right entry
//   │                            │
//   │   PathWindow               │  current section + dividers
//   │                            │
//   │   ContinueCard             │  primary CTA
//   │                            │
//   │              [Sign out]    │  tertiary footer
//   └────────────────────────────┘

import { View } from "react-native";

import { useAuth } from "@/src/features/auth/AuthContext";
import { ContinueCard } from "@/src/features/home/ContinueCard";
import { LookupButton } from "@/src/features/home/LookupButton";
import { PathWindow } from "@/src/features/home/PathWindow";
import { usePathStore } from "@/src/features/learning/pathStore";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Index() {
  const { signOut } = useAuth();
  const lastError = usePathStore((s) => s.lastError);

  return (
    <Screen scroll>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: space.lg }}>
        <LookupButton />
      </View>

      <View style={{ gap: space.xl }}>
        <PathWindow />
        <ContinueCard />
      </View>

      {lastError ? (
        <Card style={{ marginTop: space.lg }}>
          <Text variant="small" muted>
            Sync hiccup: {lastError}
          </Text>
        </Card>
      ) : null}

      <View style={{ marginTop: space.xxl, alignItems: "center" }}>
        <Button label="Sign out" variant="ghost" onPress={signOut} />
      </View>
    </Screen>
  );
}
