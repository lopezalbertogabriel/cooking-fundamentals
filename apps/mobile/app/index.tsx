import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button } from "@/src/shared/ui/Button";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";
import { supabase } from "@/src/shared/db/supabase";

export default function Index() {
  const [sessionState, setSessionState] = useState<"loading" | "none" | "active">("loading");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("[supabase] getSession failed:", error);
        setSessionState("none");
        return;
      }
      setSessionState(data.session ? "active" : "none");
      console.log(
        "[supabase] getSession OK; session:",
        data.session ? "present" : "null",
      );
    });
  }, []);

  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text variant="h1" style={{ marginBottom: space.xs }}>
          Cooking Fundamentals
        </Text>
        <Text variant="body" muted>
          Phase 1 — Foundation
        </Text>
      </View>

      {__DEV__ ? (
        <View style={{ paddingBottom: space.lg, gap: space.sm }}>
          <Text variant="small" muted style={{ textAlign: "center" }}>
            session: {sessionState}
          </Text>
          <Link href="/dev/kitchen-sink" asChild>
            <Button label="Open kitchen sink (dev)" variant="secondary" fullWidth />
          </Link>
        </View>
      ) : null}
    </Screen>
  );
}
