import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";
import { supabase } from "@/src/shared/db/supabase";

// Deep-link target for magic-link emails. Supabase's verify endpoint
// 302-redirects to <scheme>://auth/callback?code=... after validating the
// token. We swap the code for a session here, then bounce to home.

type State =
  | { kind: "exchanging" }
  | { kind: "ok" }
  | { kind: "fail" }; // missing code or exchange error — bounce to /sign-in

export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [state, setState] = useState<State>({ kind: "exchanging" });

  useEffect(() => {
    let cancelled = false;

    if (params.error_description) {
      console.error("[auth] callback error:", params.error_description);
      setState({ kind: "fail" });
      return;
    }

    const code = typeof params.code === "string" ? params.code : null;
    if (!code) {
      console.warn("[auth] callback: missing code");
      setState({ kind: "fail" });
      return;
    }

    void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (cancelled) return;
      if (error) {
        console.error("[auth] exchangeCodeForSession failed:", error);
        setState({ kind: "fail" });
      } else {
        setState({ kind: "ok" });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [params.code, params.error_description]);

  if (state.kind === "ok") return <Redirect href="/" />;
  if (state.kind === "fail") return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg }}>
        <ActivityIndicator />
        <Text variant="body" muted>
          Signing you in…
        </Text>
      </View>
    </Screen>
  );
}
