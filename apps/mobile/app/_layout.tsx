import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";

import { AuthProvider, useAuth } from "@/src/features/auth/AuthContext";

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

export default function RootLayout() {
  return (
    <AuthProvider>
      <AuthGate>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="dev/kitchen-sink" options={{ headerShown: true }} />
          <Stack.Screen name="lesson/[id]" options={{ headerShown: true }} />
        </Stack>
      </AuthGate>
    </AuthProvider>
  );
}
