# Cooking Fundamentals — Project Conventions

Project-local agent guide. The user's global `~/.claude/CLAUDE.md` (Lovely
Systems Constitution) applies on top of this; this file overrides it only
where explicitly noted.

## What this is

Mobile learning app — "Duolingo for cooking fundamentals". iOS + Android,
solo-built, free trial → paid subscription on public release.

- **Main plan:** `docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md`
- **Phase 1 PR breakdown:** `docs/plans/2026-04-24-phase-1-prs.md`
- **Origin brainstorm:**
  `docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md`

Read those before making non-trivial changes.

## Stack (locked unless explicitly revisited)

- **Mobile:** Expo (React Native, SDK 55+), TypeScript strict, expo-router,
  Reanimated 3, Gesture Handler, Skia.
- **Backend:** Supabase (Postgres + Auth + Storage + Edge Functions + RLS).
- **Payments:** RevenueCat + Apple IAP + Google Play Billing.
- **OTA:** EAS Build + EAS Submit + EAS Update.
- **Observability:** Sentry (crash), PostHog (product), OneSignal (push).

## Layout

```
apps/mobile/          Expo app (added PR 2)
content/              MDX/JSON: concepts, lessons, quiz items, skills
supabase/migrations/  SQL migrations
supabase/functions/   Deno Edge Functions (revenuecat-webhook, daily-decay-sweep)
scripts/              Content build + validate + version-hash
docs/                 brainstorms/, plans/, solutions/ (when written)
```

## Conventions

- **Package manager:** pnpm. Never `npm` or `yarn`.
- **Branch naming:** `feature/<short-slug>` for now (no YouTrack here, so
  Lovely's `alberto/{youtrack-id}` rule does not apply).
- **Commits:** conventional (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`,
  `test:`). Squash-merge to `main` once GitHub is in play.
- **TypeScript:** strict mode. No `any` in domain code. Zod at every
  boundary the app does not own (content bundle on load, RevenueCat
  webhook payloads, Supabase row reads).
- **Env:** never `process.env.X` directly. All env access goes through a
  Zod-validated loader. No secrets in commits.
- **Content:** the schema is the source of truth. The build script refuses
  to emit a bundle if validation fails. Every quiz item carries a
  `version_hash` that gets stamped onto every `review_log` row.
- **Logging:** Sentry for errors; PostHog for product events. A single
  `emit(event, props)` function in `src/features/analytics/events.ts` is
  the only PostHog call site app-wide.

## Common commands

```bash
pnpm install                       # bootstrap
pnpm --filter mobile start         # Expo dev server (after PR 2)
pnpm --filter mobile typecheck     # TS check
pnpm check                         # lint + typecheck + test (after PR 12)
```

## Working with agents on this repo

- The plan documents are the spec. Match their decisions; don't redesign
  silently.
- Update plan checkboxes (`- [ ]` → `- [x]`) when work in a PR completes.
- `/ce:work <plan-path>` is the canonical entry point for a session.
