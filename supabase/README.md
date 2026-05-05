# supabase/

Database migrations and Edge Functions for the Cooking Fundamentals
backend.

- `migrations/` — SQL migrations, versioned by timestamp
  (`YYYYMMDDHHMMSS_description.sql`).
- `functions/` — Deno Edge Functions (added later — `revenuecat-webhook`,
  `daily-decay-sweep`, …).

## First-time setup (per developer machine)

```bash
# 1. Install the Supabase CLI
brew install supabase/tap/supabase

# 2. Authenticate (opens browser)
supabase login

# 3. Link this repo to your dev Supabase project
#    project-ref is the subdomain in your project URL,
#    e.g. https://<project-ref>.supabase.co
supabase link --project-ref <your-project-ref>
```

`supabase link` writes config to `supabase/.temp/` and `supabase/config.toml`
(if you initialise a local stack) — both are gitignored.

## Applying migrations

```bash
# From repo root
supabase db push
```

Runs every SQL file in `migrations/` against the linked project, in
timestamp order. Idempotent — already-applied migrations are skipped.

## Verifying after a push

In the Supabase dashboard:

1. **Table Editor** → the new tables should be visible.
2. **Authentication → Policies** → RLS policies should show enabled.

For the v1 `profiles` migration specifically:

- `profiles` table exists with columns
  `id, display_name, timezone, created_at, updated_at`.
- RLS enabled with three policies:
  `profiles_select_own`, `profiles_update_own`, `profiles_insert_own`.
- A trigger `on_auth_user_created` on `auth.users` auto-creates a
  `profiles` row at signup.

## Authentication setup (one-time, dashboard)

For the magic-link sign-in flow (PR 5) to work, the deep-link URLs the
app uses must be allowlisted in the Supabase dashboard:

1. **Authentication → URL Configuration → Redirect URLs** → add both:
   - `cooking://**` — production / EAS dev clients
   - `exp://**` — Expo Go (URL changes per LAN; wildcard covers all)
2. **Authentication → Providers → Email** → ensure **Enable Email
   provider** is on (default on for new projects). For dev, you can
   leave **Confirm email** off so the first sign-in goes straight
   through; for production turn it on.
3. **Authentication → URL Configuration → Site URL** → can stay at the
   default; we don't ship a web client.

Without the redirect-URL allowlist entry, magic-link clicks come back
with `error_description=redirect_to is not allowed` and the app routes
the user back to `/sign-in`.
