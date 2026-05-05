import * as Linking from "expo-linking";

// Build the redirect URL the magic-link email points to.
// - In Expo Go: returns something like exp://192.168.x.x:8081/--/auth/callback
// - In a dev client / production build: returns cooking://auth/callback
//
// Both shapes must be present in the Supabase dashboard's "Redirect URLs"
// allowlist (Authentication → URL Configuration). Wildcards work:
//   exp://**         — covers any Expo Go session, regardless of LAN IP
//   cooking://**     — dev client + production
export function getAuthRedirectUrl(): string {
  return Linking.createURL("/auth/callback");
}
