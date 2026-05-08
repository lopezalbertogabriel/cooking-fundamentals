import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";

import { AuthProvider, useAuth } from "@/src/features/auth/AuthContext";
import { OfflineGate } from "@/src/features/content/OfflineGate";
import { useContentStore } from "@/src/shared/content/store";

// Routes a signed-out user is allowed to be on. Anything else redirects to
// /sign-in until they have a session.
const PUBLIC_ROUTES = new Set(["sign-in", "auth"]);

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const top = segments[0] ?? "";
    const onPublicRoute = PUBLIC_ROUTES.has(top);

    if (!session && !onPublicRoute) {
      router.replace("/sign-in");
    } else if (session && top === "sign-in") {
      router.replace("/");
    }
  }, [session, loading, segments, router]);

  return <>{children}</>;
}

// Fires the curriculum content boot once a session exists. Until then,
// children render normally (the sign-in flow doesn't need content).
// After session, gates render on the content store status:
//   - idle / hydrating  → null (splash visible until ready or gated)
//   - gated             → OfflineGate
//   - ready             → children
function ContentGate({ children }: { children: React.ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const status = useContentStore((s) => s.status);
  const boot = useContentStore((s) => s.boot);

  useEffect(() => {
    if (authLoading || !session || status !== "idle") return;
    void boot();
  }, [authLoading, session, status, boot]);

  if (!session) return <>{children}</>;
  if (status === "idle" || status === "hydrating") return null;
  if (status === "gated") return <OfflineGate />;
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <AuthGate>
        <ContentGate>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="sign-in" />
            <Stack.Screen name="auth/callback" />
            <Stack.Screen name="dev/kitchen-sink" options={{ headerShown: true }} />
            <Stack.Screen name="lesson/[id]" options={{ headerShown: true }} />
          </Stack>
        </ContentGate>
      </AuthGate>
    </AuthProvider>
  );
}
