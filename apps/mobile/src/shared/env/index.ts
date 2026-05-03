import { z } from "zod";

// Single source of truth for environment access. Never read process.env
// directly elsewhere in the app — import `env` from here. Validation runs
// once at module load; bad config crashes the app at startup with a clear
// error, not silently as `undefined` halfway through a flow.

const schema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z
    .string()
    .url("EXPO_PUBLIC_SUPABASE_URL must be a valid URL"),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1, "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required"),
});

const parsed = schema.safeParse({
  // Expo inlines EXPO_PUBLIC_* at bundle time, so these are literal strings
  // in the JS bundle (or `undefined` if missing).
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  • ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(
    `Invalid environment configuration. Check apps/mobile/.env.local against .env.local.example.\n${issues}`,
  );
}

export const env = {
  supabaseUrl: parsed.data.EXPO_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: parsed.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
} as const;
