import "react-native-url-polyfill/auto";

import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

import { env } from "@/src/shared/env";

// expo-secure-store adapter for Supabase auth session persistence.
// Note: Android secure-store has a 2 KB per-value limit. Supabase session
// payloads are typically ~1.5 KB, comfortably under. If we ever hit the
// cap, switch to async-storage for the session blob and keep secure-store
// only for the refresh token.
const SecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(env.supabaseUrl, env.supabasePublishableKey, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    // RN doesn't have URL-fragment redirects; magic-link callbacks come in
    // through a deep-link handler — see app/auth/callback.tsx.
    detectSessionInUrl: false,
    // PKCE: explicit. The SDK generates a code verifier on signInWithOtp,
    // stores it via the storage adapter above, and reads it back during
    // exchangeCodeForSession. Safer than the implicit-token flow on mobile.
    flowType: "pkce",
  },
});
