import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { env } from "@/src/shared/env";

// Storage adapter for Supabase auth session persistence. On native we
// use expo-secure-store (Keychain on iOS, EncryptedSharedPreferences on
// Android). On web, expo-secure-store doesn't implement the underlying
// APIs and throws on call — AsyncStorage's web shim (localStorage) is
// the only viable persistence layer. Web sessions are therefore not
// hardware-encrypted, which is acceptable for dev / internal testing.
//
// Note: Android secure-store has a 2 KB per-value limit. Supabase
// session payloads are typically ~1.5 KB, comfortably under.
const storageAdapter =
  Platform.OS === "web"
    ? {
        getItem: (key: string) => AsyncStorage.getItem(key),
        setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
        removeItem: (key: string) => AsyncStorage.removeItem(key),
      }
    : {
        getItem: (key: string) => SecureStore.getItemAsync(key),
        setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
        removeItem: (key: string) => SecureStore.deleteItemAsync(key),
      };

export const supabase = createClient(env.supabaseUrl, env.supabasePublishableKey, {
  auth: {
    storage: storageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    // Native: magic-link callbacks come in through a deep-link handler
    // (cooking://auth/callback). Web: the magic link returns to a URL
    // and we DO want Supabase to extract the session from the URL on
    // load. Toggle by platform.
    detectSessionInUrl: Platform.OS === "web",
    // PKCE: explicit. The SDK generates a code verifier on signInWithOtp,
    // stores it via the storage adapter above, and reads it back during
    // exchangeCodeForSession. Safer than the implicit-token flow on mobile.
    flowType: "pkce",
  },
});
