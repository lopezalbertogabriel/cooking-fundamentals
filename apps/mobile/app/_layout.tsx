import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";

import { AuthProvider, useAuth } from "@/src/features/auth/AuthContext";
import { OfflineGate } from "@/src/features/content/OfflineGate";
import { usePathStore } from "@/src/features/learning/pathStore";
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

// Once content is ready and we have a session, hydrate the user's path
// state from Supabase. New users get a fresh row at the first node;
// returning users land where they left off. Renderers below this gate
// can rely on usePathStore being populated.
function PathGate({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const status = usePathStore((s) => s.status);
  const bootstrap = usePathStore((s) => s.bootstrap);

  useEffect(() => {
    if (!userId || status !== "idle") return;
    void bootstrap(userId);
  }, [userId, status, bootstrap]);

  // No session — content gate handled it; we just pass through.
  if (!userId) return <>{children}</>;
  if (status === "idle" || status === "bootstrapping") return null;
  // 'error' falls through to children for now — Phase 5 may add a
  // dedicated error screen if it becomes a real footgun.
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <AuthGate>
        <ContentGate>
          <PathGate>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="sign-in" />
              <Stack.Screen name="auth/callback" />
              <Stack.Screen name="session/index" options={{ headerShown: true }} />
              <Stack.Screen name="library/index" options={{ headerShown: true }} />
              <Stack.Screen name="library/[sectionId]" options={{ headerShown: true }} />
              <Stack.Screen name="dev/kitchen-sink" options={{ headerShown: true }} />
              <Stack.Screen name="lesson/[id]" options={{ headerShown: true }} />
            </Stack>
          </PathGate>
        </ContentGate>
      </AuthGate>
    </AuthProvider>
  );
}
