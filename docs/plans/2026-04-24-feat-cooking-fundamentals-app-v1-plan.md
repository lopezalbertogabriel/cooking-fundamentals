---
title: Cooking Fundamentals App — V1 (Core Branch)
type: feat
status: active
date: 2026-04-24
origin: docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md
---

# Cooking Fundamentals App — V1 (Core Branch)

> **Home-screen + core-loop shape redesigned** in
> [docs/plans/2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md](2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md).
> The original concept/lesson + per-branch-grid model in this plan was
> replaced by section-shaped curriculum + linear path + Continue card.
> Refer to the redesign plan for the canonical home / session / library
> shape; this document still owns the broader v1 story (auth, env,
> content pipeline foundations, monetization, streak design).

## Enhancement Summary

- **Deepened on:** 2026-04-24
- **Sections enhanced:** Data model (RLS SQL), Content pipeline (Zod schema), Learning engine (idempotent submit), Monetization (webhook signature verification), Streak mechanics (TZ-correct day computation), Stack (project layout).
- **Approach:** rather than running a large review-agent sweep, we added concrete, copy-paste-ready snippets at the highest-risk surfaces so the founder can start Phase 1 without re-deriving patterns.

### Key improvements

1. Explicit Supabase RLS SQL for user-scoped tables — closes the biggest data-leak risk.
2. RevenueCat webhook signature-verification pattern — closes the biggest billing-integrity risk.
3. Idempotent quiz-submit skeleton with content-version pinning — protects mastery math against network loss and content updates.
4. Timezone-correct "local day" computation — protects streak integrity against DST, travel, and offline midnight transitions.
5. Zod-based content-schema validation at build time — catches authoring errors before they ship.
6. Suggested `apps/mobile/src/` layout — solo-founder jumpstart that matches the plan's feature boundaries.

### New considerations surfaced

- Content items must be referenced by **stable IDs plus version hash** in `review_log`. Never delete IDs; supersede.
- Streak "day" must be computed with the user's stored timezone, not `NOW()`. Server logic needs `AT TIME ZONE`.
- RevenueCat webhook must verify the `Authorization` header shared secret **and** enforce replay protection via `event.id` de-dup.

## Amendments

Post-write changes. Body sections below remain as originally planned;
read this section first to see what's been revised.

- **2026-05-06 — skill claim + journal dropped from v1.** After
  building and playing the core loop end-to-end, the skill-claim
  mechanic felt bolt-on rather than core. The IRL-bridge intent
  survives in a much lighter form, parked under Future Considerations
  ("Past-lessons index with 'tried IRL' markers"). v1 ships without a
  `skill` / `skill_requirement` / `skill_claim` schema. References to
  these in Phase 4-min, the data model, the system-wide impact
  section, and acceptance criteria below are now historical. Phase
  4-min in the milestone-A plan is dropped; step 7 (demo recording)
  is now the immediate next step after step 5c-slim.

## Overview

Ship the first version of a native mobile cooking-skills learning app ("Duolingo
for cooking") — iOS + Android, built by a solo founder, targeted first at
friends for private beta and then at a paid public release. V1 ships the
**core branch only**: ~30 theory lessons covering salt, fat, acid, heat, and
core technique, tied to a mastery-gated skill journal. Medium gamification
(streak + XP + levels + linear skill path) and a 7-day-trial subscription
are in v1 scope (see brainstorm:
`docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md`).

## Problem Statement

Most cooking apps are recipe catalogues. Few teach **why** a technique works,
so users remain dependent on recipes and never develop independent judgment.
The app targets the gap: teach first principles (salt/fat/acid/heat), gate
skill claims behind theory mastery, and build a personal cooking journal
that compounds value over months. A Duolingo-style daily habit mechanic
drives retention; a per-user skill journal differentiates from generic
learning clones and gives a hard-to-replace reason to stay.

## Proposed Solution

A single Expo (React Native) app for iOS + Android, backed by Supabase and
monetized via RevenueCat. Content lives as version-controlled MDX/JSON in
the app repo, compiled into a bundle and shipped via EAS Update for fast
iteration without store review. The user experience is a linear
Duolingo-style path segmented into chapters (Foundations → Salt → Fat →
Acid → Heat → Technique), with a mastery-gated skill journal layered on
top.

### Key product rules (carried from brainstorm)

- **Core loop:** open app → ~3–5 min session (theory micro-cards + 10–15
  quiz items) → reward screen (XP, streak, skill-unlock reveal).
- **Theory unlocks skill-claim rights.** Mastering the concepts a skill
  depends on enables the user to claim that skill in the journal.
  *(see brainstorm: theory/skill gate decision.)*
- **Skill claim = self-rating 1–5 + optional note.** No photos in v1.
  *(see brainstorm: skill proof decision.)*
- **Mastery = adaptive 100% rolling.** Concrete v1 rule: 4 consecutive
  correct answers across at least 2 sessions; decays after 14 days without
  a successful review. *(see brainstorm: quiz-pass threshold.)*
- **Streak rule:** any completed quiz keeps the streak alive; logging a
  cooked skill that day earns a **shield** that auto-consumes to protect
  one missed day; hold max 2. *(see brainstorm: streak policy.)*
- **Core-first content.** Side branches (vegetarian, Italian, desserts,
  …) are explicitly out of v1. *(see brainstorm: content structure.)*
- **Accounts from day one.** Email, Apple, Google. Anonymous pre-account
  state is allowed only for the first pre-paywall lesson (migrated on
  sign-up). *(see brainstorm: accounts decision.)*
- **Monetization:** one hard paywall after onboarding/lesson-2, 7-day
  free trial, annual $59.99 default + monthly $9.99. *(see brainstorm:
  monetization decision.)*

## Technical Approach

### Stack

| Layer | Choice | Rationale |
|---|---|---|
| Mobile framework | Expo (SDK 55+, RN 0.83, New Arch) + TypeScript | Single codebase, EAS pipelines, full ecosystem for all required libs in 2026. |
| Animations | Reanimated 3 + Gesture Handler + Skia | Duolingo-polish reward animations. |
| Backend | Supabase (Postgres + Auth + Storage + Edge Functions + RLS) | Relational data fits learning domain; RLS gates per-user rows without custom API. |
| Payments | RevenueCat + Apple IAP + Google Play Billing | Industry default for solo devs; free up to $2.5K MTR then 1%. |
| Paywall UI | RevenueCat Paywalls (remote-configured) | A/B test copy without rebuilding. |
| OTA updates | EAS Update (production + preview channels) | CodePush is dead; EAS Update ships content in minutes. |
| Analytics | PostHog (product) + RevenueCat (subscription) | Events, funnels, flags, session replay, experiments in one SDK. |
| Push | OneSignal | Scheduling + segments out of the box; free to 10k subs. |
| Crash/perf | Sentry (React Native) | Not optional. Instrument from day one. |
| Content | MDX + JSON in repo, compiled to bundle, delivered via EAS Update | Git-native authoring; versioning + rollback free. |

#### Research insights — suggested project layout

Keep the domain seams visible from the top. Feature folders over
type folders; co-locate tests and components.

```
apps/mobile/
  App.tsx
  eas.json
  src/
    app/                 # expo-router entry, layouts, navigation
    features/
      auth/              # sign-in screens, anon-migration logic
      onboarding/        # value quiz, promise screen
      content/           # bundle loader, MDX renderer, content types
      engine/            # session planner, mastery rule, submit
      lesson/            # lesson runner, quiz-type components
      journal/           # skill list, claim flow, history
      gamification/      # streak, shield, XP, level, reward screens
      billing/           # RevenueCat wrapper, paywall entry
      analytics/         # PostHog wrapper, event taxonomy
      settings/          # profile, TZ, notifications, delete-account
    shared/
      ui/                # primitives: Button, Card, BottomSheet
      theme/             # tokens, typography, motion
      db/                # supabase client, local cache, sync queue
      zod/               # shared schemas (content, RC payloads)
      hooks/             # useTimezone, useEntitlement, useStreak
    lib/
      tz.ts              # local-day math
      idempotency.ts     # UUID minting, pending-queue
supabase/
  migrations/            # sql, versioned
  functions/
    revenuecat-webhook/
    daily-decay-sweep/
content/
  concepts/ lessons/ quiz_items/ skills/ media/ locales/
scripts/
  build-content-bundle.ts
  validate-content.ts
  version-hash.ts
docs/
  brainstorms/ plans/ solutions/
```

**State management:** TanStack Query for server state + Zustand for
local UI/session state. Do not introduce Redux or MobX in v1.

**Parsing boundaries:** Zod at every boundary that the app does not
own — content bundle on load, RevenueCat payloads in the webhook,
Supabase row reads that leave the repo types unenforced.

### Architecture (high level)

```
┌────────────────────────────────────────────────────────────────┐
│                    Expo App (iOS + Android)                    │
│                                                                │
│  UI (React Native) ── Content Bundle (bundled + EAS Update)    │
│        │                                                       │
│        ├── Learning Engine (TypeScript, local-first)           │
│        ├── Skill Journal (local-first, synced)                 │
│        └── Auth & Billing SDKs (Supabase, RevenueCat)          │
└──────┬─────────────────────────────────────────────────────────┘
       │ TLS
┌──────▼──────────────────────────────────────────────────────┐
│  Supabase                                                   │
│    ├── auth.users              (email/Apple/Google)         │
│    ├── public.profiles         (XP, level, streak, TZ, …)   │
│    ├── public.user_concept_state                            │
│    ├── public.review_log       (append-only)                │
│    ├── public.skill_claim      (append-only + edits table)  │
│    ├── public.streak_day                                    │
│    ├── public.subscription     (entitlement cache)          │
│    └── Edge Functions                                       │
│          ├── revenuecat_webhook → subscription table        │
│          └── daily_decay_sweep (cron, UTC + user TZ)        │
└──────▲──────────────────────────────────────────────────────┘
       │
       │  RevenueCat webhook (HMAC)
┌──────┴──────────┐
│   RevenueCat    │── StoreKit 2 / Play Billing
└─────────────────┘
```

### Data model

```mermaid
erDiagram
  PROFILE ||--o{ USER_CONCEPT_STATE : has
  PROFILE ||--o{ REVIEW_LOG : logs
  PROFILE ||--o{ SKILL_CLAIM : claims
  PROFILE ||--o{ STREAK_DAY : accrues
  PROFILE ||--|| SUBSCRIPTION : has
  LESSON ||--o{ LESSON_CONCEPT : contains
  LESSON_CONCEPT }o--|| CONCEPT : references
  SKILL ||--o{ SKILL_REQUIREMENT : requires
  SKILL_REQUIREMENT }o--|| CONCEPT : needs_mastery_of
  QUIZ_ITEM }o--|| CONCEPT : primarily_tests
  QUIZ_ITEM }o--o{ CONCEPT : also_tests
  USER_CONCEPT_STATE }o--|| CONCEPT : tracks
  REVIEW_LOG }o--|| QUIZ_ITEM : answered
  REVIEW_LOG }o--|| CONCEPT : reinforces
  SKILL_CLAIM }o--|| SKILL : for
```

**Content tables (read-only, hydrated from bundle at runtime):**

- `concept(id, version_hash, title, summary_mdx, difficulty, media_refs[])`
- `lesson(id, chapter, ordinal, title, intro_mdx)`
- `lesson_concept(lesson_id, concept_id, ordinal)`
- `quiz_item(id, version_hash, type, primary_concept_id, secondary_concept_ids[], stem_mdx, options_json, correct_answer_json, explanation_mdx, media_refs[], locale)`
- `skill(id, title, description_mdx, chapter, icon)`
- `skill_requirement(skill_id, concept_id)`

**User-state tables (read/write, RLS gated by `auth.uid()`):**

- `profile(id PK=auth.uid, display_name, timezone, level, total_xp,
  current_streak, longest_streak, last_active_date, shields_held,
  dob, trial_starts_at, ...)`
- `user_concept_state(user_id, concept_id, correct_streak, last_seen_at,
  mastered_at, total_seen, total_correct)` — composite PK
- `review_log(id, user_id, quiz_item_id, content_version_hash, concept_id,
  correct, response_ms, session_id, submitted_at)` — append-only,
  stores `content_version_hash` so mastery math stays correct across
  content updates
- `skill_claim(id, user_id, skill_id, rating, note, claimed_at,
  mastery_snapshot_json)` — append-only; edits go to
  `skill_claim_revision(id, claim_id, rating, note, edited_at)`
- `streak_day(user_id, day_local_date, source)` — composite PK; `source`
  is `quiz`, `shield`, or `skill_log`
- `subscription(user_id, rc_entitlement, product_id, expires_at,
  status, trial_ends_at, last_webhook_at)`

Row-level security: every user-state table has a policy
`user_id = auth.uid()`; content tables are public-read via the bundle,
so no DB policy needed unless mirrored server-side later.

#### Research insights — RLS policy template

Apply the same shape to every user-scoped table. The pattern below avoids
the most common Supabase mistakes: policies that omit `WITH CHECK` (lets
a row owned by user A be written with `user_id = B`), and policies that
grant `USING (true)` while relying on app-layer filtering.

```sql
-- Enable RLS
alter table public.review_log enable row level security;

-- Read your own rows
create policy "review_log_select_own"
  on public.review_log for select
  using (auth.uid() = user_id);

-- Insert only rows that belong to you
create policy "review_log_insert_own"
  on public.review_log for insert
  with check (auth.uid() = user_id);

-- Append-only: no update/delete policy at all → PostgREST returns 403.
-- For mutable tables (profile, user_concept_state) add UPDATE with both
-- USING and WITH CHECK to prevent user_id rewrite:
create policy "profile_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);
```

Edge Functions that need to bypass RLS (e.g., RevenueCat webhook writing
to `subscription`) use the service-role key. Never ship the service-role
key to the client.

### Learning engine specification

**Mastery rule (v1):**

```
on quiz_submit(user, item, correct):
  log row to review_log (always)
  for each concept c in {primary_concept_id} ∪ secondary_concept_ids:
    s = user_concept_state[user, c]
    if correct:
      s.correct_streak += 1
      s.total_correct += 1
      if s.correct_streak >= 4 and
         distinct_sessions_in_review_log(user, c, last=4) >= 2:
        s.mastered_at = now
    else:
      s.correct_streak = 0
      s.mastered_at = null
    s.last_seen_at = now
    s.total_seen += 1
```

**Decay sweep (daily Edge Function, per user TZ):**

```
for each user_concept_state where
   mastered_at is not null
   and last_seen_at < now - 14 days:
   flag "needs_review" = true   # UI badge, does NOT unset mastered_at or revoke claims
```

**Skill-claim gate:**

```
can_claim(user, skill) :=
  all concept in skill_requirement(skill):
    user_concept_state[user, concept].mastered_at is not null
    and not needs_review
```

**Session item selection (12 items target):**

1. Warm-up (1 item): most recently mastered concept, MCQ variant.
2. New (0.7 × remaining): next-lesson concepts, in lesson order.
3. Review (0.3 × remaining): items from concepts sorted by
   `(days_since_last_seen × 1 / (correct_streak + 1))` — oldest and
   shakiest first. If review queue empty, backfill with new.
4. Cooldown (1 item): an item the user will likely get right, to end
   on a win.

Ratio shifts to 40 new / 50 review / 10 warmup once review queue
sustains ≥ 30 items (post-v1 tuning; parameter lives in PostHog flag).

#### Research insights — idempotent quiz submit

The app is local-first: a submission must survive network loss and
app crash without double-crediting mastery. Pattern:

```ts
// apps/mobile/src/engine/submit.ts
type Attempt = {
  attempt_id: string;         // UUID v4, generated on the device
  session_id: string;
  quiz_item_id: string;
  content_version_hash: string;  // from the content bundle at submit time
  correct: boolean;
  response_ms: number;
  submitted_at: string;       // ISO, device clock (server re-stamps)
};

export async function submitAttempt(a: Attempt) {
  // 1. Persist locally first — this is the source of truth until synced.
  await localDb.putPending(a);

  // 2. Optimistically update in-memory mastery state for instant UI.
  applyOptimistic(a);

  // 3. Try to sync. On failure, leave in pending; retry on reconnect.
  try {
    await supabase.from("review_log")
      .upsert(a, { onConflict: "attempt_id", ignoreDuplicates: true });
    await localDb.markSynced(a.attempt_id);
  } catch (err) {
    // Fire-and-forget; reconnect handler flushes pending queue.
  }
}
```

Server side: `review_log.attempt_id` is a `uuid PRIMARY KEY`. The upsert
with `ignoreDuplicates` makes retries safe — a duplicate row never
double-counts in the mastery trigger. Because `content_version_hash` is
stamped at submit time, later content edits do not retroactively change
a row's semantics.

**Session resume:** if the user closes the app mid-lesson, on reopen the
engine reads the local `session_id` with its pending attempts and resumes
at the next unanswered item in the planned sequence. Content version is
frozen for the session's lifetime.

### Quiz item types (v1)

| Type | Example | Interaction | Notes |
|---|---|---|---|
| MCQ (incl. scenario) | "Onions went dark brown at 2 min — cause?" | Tap one of 4 | Workhorse; 80% of items. |
| Image identification | "Which pan is ready to sear?" | Tap the image | A/B or 4-up. |
| Image A/B | "Which shows Maillard vs burn?" | Tap one of 2 | Fastest, most delightful. |
| Tap-to-order | "Order: sear, deglaze, reduce, mount" | Drag-to-reorder (3–5 items) | VoiceOver reorder-gesture support required. |

Defer to v2: drag-to-match, free-text, LLM-graded short answer, voice.

### Content pipeline

- Repo layout:
  ```
  content/
    concepts/<id>.mdx           # concept title + summary + media refs
    lessons/<chapter>/<n>-<slug>.mdx
    quiz_items/<concept_id>/*.json
    skills/<id>.mdx
    media/<id>.{jpg,png,webp}
    locales/en.json             # string table keyed by id
  scripts/
    build-content-bundle.ts     # compiles → content-bundle.json
    validate-content.ts         # lints schema, required fields, alt text
    version-hash.ts             # deterministic hash per item for ReviewLog
  ```
- Author flow: outline in MDX → LLM fills quiz variations and examples →
  `pnpm content:validate` → commit → `eas update --branch production`.
- Every `concept` and `quiz_item` carries a `version_hash` so mastery
  history stays correct across edits.
- App ships with a bundled snapshot so cold-start works offline even
  when EAS Update has never fetched.
- I18n-ready: `locale` field on content rows from day one; v1 is
  `en` only.

#### Research insights — content schema validation with Zod

Parse at the boundary; trust inside. The build script validates every
MDX/JSON file against Zod schemas and refuses to emit a bundle on
failure — authoring mistakes never reach the app.

```ts
// scripts/content-schema.ts
import { z } from "zod";

export const ConceptId = z.string().regex(/^c_[a-z0-9_]+$/);
export const Locale = z.enum(["en"]); // extend later

export const QuizItem = z.discriminatedUnion("type", [
  z.object({
    id: z.string().regex(/^q_[a-z0-9_]+$/),
    version_hash: z.string().length(12),
    locale: Locale,
    type: z.literal("mcq"),
    primary_concept_id: ConceptId,
    secondary_concept_ids: z.array(ConceptId).default([]),
    stem_mdx: z.string().min(1),
    options: z.array(z.string()).length(4),
    correct_index: z.number().int().min(0).max(3),
    explanation_mdx: z.string().min(1),
    media_refs: z.array(z.string()).default([]),
  }),
  z.object({
    id: z.string(),
    version_hash: z.string().length(12),
    locale: Locale,
    type: z.literal("image_ab"),
    primary_concept_id: ConceptId,
    secondary_concept_ids: z.array(ConceptId).default([]),
    stem_mdx: z.string(),
    image_a: z.string(),
    image_a_alt: z.string().min(1), // alt text required
    image_b: z.string(),
    image_b_alt: z.string().min(1),
    correct: z.enum(["a", "b"]),
    explanation_mdx: z.string(),
  }),
  // … image_id, order variants follow same pattern
]);

export type QuizItem = z.infer<typeof QuizItem>;
```

Same pattern for `Concept`, `Lesson`, `Skill`. The `version_hash` is
computed deterministically (stable JSON serialization + SHA) so every
commit that changes semantics produces a new hash — `review_log.content_version_hash`
then tells you which version of the item each answer was against.

### Monetization

- RevenueCat SDK on iOS + Android, single offering with two products
  (`annual_5999`, `monthly_999`).
- Annual default, monthly secondary, 7-day intro offer on annual.
- Paywall placement: **after lesson 2 reward screen** (soft account wall
  comes first after lesson 1). Hard block on lesson 3+ and on claiming
  skills that require a gated concept.
- RevenueCat Paywalls template (remote config); one variant v1.
- RevenueCat webhook → Supabase Edge Function → `subscription` row →
  entitlement cache mirrored client-side with short TTL.
- Grace period 16 days, Family Sharing on the annual SKU.
- Restore Purchases entry in Settings; deep link to store-managed sub.
- App Store reviewer bypass account configured before submit.

#### Research insights — RevenueCat webhook Edge Function

Webhooks are trust boundaries. Two failure modes to close: forged
requests (someone hits the endpoint directly) and replayed events
(valid request sent twice). Minimal Deno/Supabase Edge Function:

```ts
// supabase/functions/revenuecat-webhook/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";

const AUTH_SECRET = Deno.env.get("REVENUECAT_WEBHOOK_AUTH")!;
const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  // 1. Verify shared-secret Authorization header.
  if (req.headers.get("authorization") !== `Bearer ${AUTH_SECRET}`) {
    return new Response("unauthorized", { status: 401 });
  }

  const payload = await req.json();
  const event = payload.event;

  // 2. Replay protection: RC guarantees event.id uniqueness.
  const { error: dupErr } = await sb
    .from("webhook_events")
    .insert({ id: event.id, type: event.type, received_at: new Date() });
  if (dupErr?.code === "23505") return new Response("dup", { status: 200 });

  // 3. Resolve to our user. RC `app_user_id` = our auth.uid() (set at purchase).
  const userId = event.app_user_id;

  // 4. Apply state transition. RC gives us the canonical entitlement.
  const entitlement = (event.entitlement_ids ?? [])[0] ?? null;
  await sb.from("subscription").upsert({
    user_id: userId,
    rc_entitlement: entitlement,
    product_id: event.product_id,
    status: event.type,                     // INITIAL_PURCHASE, RENEWAL, …
    expires_at: event.expiration_at_ms
      ? new Date(event.expiration_at_ms).toISOString()
      : null,
    last_webhook_at: new Date().toISOString(),
  });

  return new Response("ok");
});
```

**Client-side belt-and-braces:** after a purchase completes, immediately
call `Purchases.getCustomerInfo()` and refresh the local entitlement
cache — don't wait for the webhook to be visible. The server remains
source of truth; the client is allowed to be briefly ahead of it.

**Never trust `event.app_user_id` blindly** — when you configure
RevenueCat, set `appUserID` at login to the Supabase `auth.uid()` only.
Do not allow clients to rewrite it.

### Onboarding flow (v1)

1. **Value quiz (3–5 questions):** skill level, what they want to cook,
   time available, confidence 1–5. Stored for personalization and funnel
   cohort analytics.
2. **Promise screen:** "Based on your answers, we'll start with Heat
   Control. Most users feel confident in 2 weeks." (No fake progress
   spinners.)
3. **Lesson 1 (anonymous, device-scoped):** real content, real reward
   screen. Progress persisted against a local anon id.
4. **Soft account wall:** email / Apple / Google. On signup, anon state
   is migrated to the new `user_id` server-side.
5. **Lesson 2 (free, authenticated).**
6. **Hard paywall** with RevenueCat Paywalls template.
7. **Push-permission ask** is triggered *after* first completed lesson
   reward, not on launch.

### Streak & shield mechanics

- **Day boundary** is user-selected timezone, stored on `profile.timezone`
  at signup (guessed from device, user-editable in Settings).
- **DST + travel:** day transitions clamped at one per 20 hours to avoid
  double-credit or double-break.
- **Shield earn:** one skill-journal log per day awards one shield
  (idempotent per local day). Cap 2; already-at-cap logs don't waste
  the entry — shield simply doesn't increment.
- **Shield consume:** on next open or daily decay sweep, if the previous
  local day had no `streak_day` row and shields > 0, auto-consume one
  and backfill a `streak_day(source=shield)` row. Toast on next open:
  "1 shield protected your streak last night."
- **Copy:** never "streak lost". Always "we used a shield" or "start
  fresh — your journal is intact."

#### Research insights — TZ-correct "local day" computation

Every day-boundary decision (streak increment, shield consume, decay
sweep) must be evaluated in the user's stored timezone, not UTC and
not the device's current TZ. Postgres handles this natively:

```sql
-- Insert streak_day keyed to the user's local day, not UTC.
insert into public.streak_day (user_id, day_local_date, source)
select
  $1 as user_id,
  (now() at time zone p.timezone)::date as day_local_date,
  'quiz' as source
from public.profiles p
where p.id = $1
on conflict (user_id, day_local_date) do nothing;

-- Daily decay sweep — runs hourly, writes only users whose local time
-- is between 00:00 and 01:00 (once per user per day):
with due as (
  select id, timezone
  from public.profiles
  where extract(hour from (now() at time zone timezone)) = 0
)
update public.user_concept_state s
set needs_review = true
from due
where s.user_id = due.id
  and s.mastered_at is not null
  and s.last_seen_at < now() - interval '14 days';
```

**Clamp rule for DST + travel:** before crediting a new
`streak_day` row, assert that the user's local date is strictly greater
than the previous `last_active_date` on `profile`, and that the device
timestamp is at least 20 hours past the previous one. This prevents
double-credit when a user crosses the dateline west or when DST adds
an hour.

**On TZ change:** do not retro-rewrite historical `streak_day` rows.
Store the row with the TZ that was in effect, accept the minor
inconsistency. Going the other way (re-materializing from
`review_log.submitted_at` against the new TZ) risks revoking prior
streak days.

### Implementation Phases

Rough calendar-weeks for a solo founder working ~full-time. Not a
commitment; a sequencing guide. All code under `apps/mobile/`;
content under `content/`.

#### Phase 1 — Foundation (week 1–2)
Deliverables:
- Expo app scaffolded (SDK 55, TS, New Arch enabled).
- Supabase project (dev + prod), `profiles` table, RLS baseline.
- Auth flows: email magic-link, Apple Sign-In (key on `sub`), Google.
- EAS Build + Submit + Update configured; preview and production channels.
- Sentry + PostHog + OneSignal wired; `distinct_id = auth.uid()` from
  day one; OneSignal `external_id = auth.uid()`.
- CI (GitHub Actions): lint, typecheck, unit tests.
Exit criteria: an installable TestFlight/Play internal build that can
sign in and reach a home screen.

#### Phase 2 — Content pipeline (week 2–3)
Deliverables:
- Content schema (concept, lesson, quiz_item, skill, skill_requirement).
- Build script: validate → version-hash → emit `content-bundle.json`.
- `useContent()` hook; bundle loads from local file, EAS Update refreshes.
- Write 3 concepts + 1 lesson + 6 quiz items + 1 skill end-to-end as a
  vertical slice.
Exit criteria: lesson renders from bundle, quiz items render, no app
code knows about specific lesson content.

#### Phase 3 — Learning loop (week 3–5)
Deliverables:
- `user_concept_state`, `review_log`, `session` tables + RLS.
- Session planner (item-selection algorithm above).
- Quiz runner: MCQ, image-ID, image-A/B, tap-to-order components.
- Mastery rule implementation, content-version-hash on every log row.
- Idempotency key per item answer (client-generated UUID) for
  network-loss safety; session resume from local store.
- Reward screen stub.
Exit criteria: a user can complete a lesson, answer 12 items, and
master a concept — verified by inspecting `review_log` + `user_concept_state`.

#### Phase 4 — Skill journal (week 5–6)
Deliverables:
- `skill`, `skill_requirement`, `skill_claim`, `skill_claim_revision`
  tables.
- Skill-tree UI: linear Duolingo-style path with chapter segments.
- Claim flow: 1–5 rating + optional note; blocked if gate unmet with
  CTA to the deficit lesson.
- Journal list + detail view (immutable history; edits append-only).
- Mastery-decay badge ("refresh"); claim and journal entries never
  revoked.
Exit criteria: user can claim a skill after mastering its concepts; the
claim persists across reinstall.

#### Phase 5 — Gamification (week 6–7)
Deliverables:
- `streak_day` table + daily decay Edge Function (per-user TZ).
- Streak counter UI, shield icon, streak-milestone animation at 3/7/14/30.
- XP + level (level = floor(total_xp / 100) for v1; simple).
- Reward screen animations (Reanimated + Skia): XP tick, streak flame,
  skill-unlock reveal.
- Haptics + sound + global mute toggle.
Exit criteria: streak survives a missed day iff a shield is held;
milestone animations fire; no jank on mid-tier Android.

#### Phase 6 — Monetization (week 7–8)
Deliverables:
- RevenueCat configured, products live in App Store Connect + Play Console.
- Webhook Edge Function + `subscription` table + entitlement cache.
- Paywall placement (post-L2), Restore Purchases, subscription-management
  deep link, legal/terms/privacy/auto-renew disclosures.
- Free-trial UX, grace-period handling, Family Sharing on annual.
- Reviewer bypass account.
Exit criteria: sandbox purchase + restore + cancel + grace all exercised
end-to-end on both stores.

#### Phase 7 — Onboarding + Polish (week 8–9)
Deliverables:
- Onboarding value quiz + promise screen + anon→registered migration.
- Push permission ask timing, streak-at-risk reminder (time-of-day
  heuristic learned after 7 sessions).
- Delete account (Apple 5.1.1(v)), data export JSON, forgot password.
- Accessibility pass: VoiceOver, Dynamic Type, alt text on all media,
  tap-to-order alt interaction.
- Age gate (DOB, 13+ minimum), ToS, privacy policy, content disclaimer.
Exit criteria: Apple/Google compliance checklist clean; accessibility
audit passes.

#### Phase 8 — Beta prep (week 9–10)
Deliverables:
- Full 30-lesson core content authored, validated, LLM-polished.
- TestFlight + Play internal testing links for friends.
- Analytics dashboard in PostHog (onboarding funnel, activation,
  retention, monetization, streak, errors).
- Feature flags for paywall gating and content gates (kill switches).
- Support email + in-app typo feedback.
Exit criteria: friends cohort installed, first retention readout
after 14 days.

## Alternative Approaches Considered

- **Flutter instead of Expo.** Better default render perf and cleaner
  errors, but a smaller ecosystem for this exact stack (RevenueCat,
  PostHog, Supabase are second-class), and no OTA story as mature as
  EAS Update. Rejected because the founder is shipping alone and needs
  every library to be first-class.
- **Native (Swift + Kotlin) from day one.** Best polish ceiling, but
  ~2× development effort for a solo founder trying to reach friends-beta
  in ~2 months. Rejected.
- **Firebase instead of Supabase.** Firestore's query model fights
  leaderboards and analytical SQL the moment they appear; Google's
  mobile-auth coupling is more restrictive. Rejected.
- **Convex.** Great DX and reactive queries, but vendor lock-in to a
  proprietary runtime and compute-based billing that can surprise.
  Rejected for v1; revisit if doc-shaped state ever dominates.
- **Direct StoreKit 2 + Play Billing.** Saves ~1% on RC fees above $2.5K
  MTR, costs weeks of solo-dev time. Rejected.
- **FSRS scheduler at v1.** State of the art but requires ≥ ~1k
  reviews/user for personalized training. V1 ships the simpler streak
  rule above; `review_log` schema is FSRS-compatible, so the switch
  later is data-safe.
- **Branching skill tree UI at v1.** Looks empty with ~30 lessons.
  Deferred to v2 alongside the first side branches. V1 uses a linear
  path segmented into chapters — forward-compatible with forks.
- **Freemium with scan-style limits.** Works for apps with viral loops
  (Yuka). Not this app. Rejected in favor of post-onboarding hard paywall.

## System-Wide Impact

### Interaction graph

User answers a quiz item → client appends to local review log with
idempotency key → Supabase insert on `review_log` → trigger (or app-side
logic) updates `user_concept_state` → if mastery achieved, `skill_claim`
gate re-evaluates → any unlock event fires a PostHog analytics event →
session completes → XP/streak mutation on `profile` → reward screen →
OneSignal re-schedules the streak-at-risk reminder.

Subscription path: user taps "Start trial" → RevenueCat purchase →
StoreKit/Play receipt → RC server → webhook → Edge Function → writes
`subscription` row → app refreshes entitlement cache → paywall dismisses
→ PostHog `trial_started` fires.

### Error & failure propagation

- **Network loss mid-quiz:** client retries with the same idempotency
  key on reconnect; server deduplicates. XP and streak credit are
  optimistic on-device; server is source of truth — conflict rule is
  "server wins, client reconciles."
- **RevenueCat webhook delay:** local entitlement cache has a TTL of
  10 minutes; after purchase, app calls RC `getCustomerInfo()` directly
  to avoid a bad user moment while the webhook is in flight.
- **EAS Update fetch fail:** app falls back to bundled snapshot. Version
  mismatch between content bundles is tolerated because every log row
  carries `content_version_hash`.
- **Supabase outage:** session continues read-only from local cache;
  writes queue with idempotency keys and flush on reconnect.

### State lifecycle risks

- **Anon → registered migration:** if the user closes the app between
  finishing lesson 1 anon and signing up, anon rows must be claimable
  for 7 days via a device-local anon id. After 7 days, anon rows are
  GC'd.
- **Streak shield idempotency:** a user logging multiple skills on the
  same local day must not mint multiple shields. Shield earn is keyed
  on `(user_id, local_day)`.
- **Mastery decay vs claim:** decay flags `needs_review`, never
  revokes `mastered_at` or the `skill_claim` row. Claims remain
  part of the user's history permanently (edit-only, append-only).
- **Uninstall + reinstall with trial already used:** RevenueCat keys on
  Apple/Google store identity, so the trial does not reset. Paywall
  copy must surface "You've used your trial" clearly.

### API surface parity

Not applicable in the classic sense — only one surface (the mobile app).
All server logic lives in Postgres + Edge Functions with RLS.

### Integration test scenarios

1. User completes lesson 1 anon, closes app, reopens, signs up — all L1
   review-log rows and XP appear under the new user id.
2. User masters a concept, goes offline 15 days, opens app — concept
   shows `needs_review` badge; corresponding skill-claim CTA is blocked
   until one successful review.
3. User on iOS buys annual trial, cancels in App Store during trial —
   access remains until trial end, then entitlement revokes within
   minutes of renewal failure.
4. User completes a quiz and earns a shield; skips the next day; opens
   app on day 2 — streak is intact, shield count decreased by 1, toast
   shown once.
5. Content update via EAS Update edits a quiz item answer key; user
   already had `mastered_at` on that concept — mastery state is not
   recomputed against the new version; subsequent reviews use the
   new version.

## Acceptance Criteria

### Functional requirements (v1)

- [ ] User can sign up via email, Apple, or Google and sign in on any
      device with full state restore.
- [ ] First lesson is playable without an account; progress migrates on
      signup.
- [ ] Lesson renders theory cards + 10–15 quiz items per session.
- [ ] Four quiz types shipped: MCQ (incl. scenario), image-ID, image A/B,
      tap-to-order.
- [ ] Mastery logic: 4 consecutive correct across ≥ 2 sessions marks
      concept mastered; 14-day decay flags `needs_review`.
- [ ] Skill-claim gate blocks claim until all required concepts are
      mastered and not needs-review; CTA routes user to deficit lesson.
- [ ] Skill claim stores rating 1–5 + optional note; append-only history
      with edit-revisions.
- [ ] Streak counter increments on any completed quiz day; milestone
      animations at 3/7/14/30.
- [ ] Shield earn on daily skill-journal log; cap 2; auto-consume on
      missed day.
- [ ] Paywall placed after lesson 2, annual default $59.99 + monthly
      $9.99, 7-day free trial.
- [ ] Restore Purchases + manage-subscription deep link functional.
- [ ] Delete account, data export, forgot password implemented.
- [ ] Streak-at-risk push scheduled per user TZ; opt-in prompt appears
      after first reward screen.

### Non-functional requirements

- [ ] Cold start to home screen < 2.5 s on iPhone 13 / Pixel 7a.
- [ ] 60 fps on all reward animations on mid-tier Android.
- [ ] No crash or unhandled error on the golden flow in Sentry over a
      friends-beta week.
- [ ] Offline: user can complete at least one full session with no
      network connectivity and have it sync on reconnect.
- [ ] All quiz items have alt text; VoiceOver can complete every quiz
      type; Dynamic Type supported on all text.

### Quality gates

- [ ] TypeScript strict mode, zero `any` in domain code.
- [ ] Unit tests for mastery logic, shield logic, session planner,
      anon-migration logic (≥ 90% branch coverage on these modules).
- [ ] Content validator runs in CI; build fails on schema violations,
      missing alt text, or unresolvable concept references.
- [ ] EAS Update preview channel tested before every production push.
- [ ] App Store + Play Store submission pre-flight checklist passed
      (privacy nutrition labels, data safety form, age rating).

## Success Metrics

Friends-beta phase (first 50–100 users):
- **Activation:** ≥ 70% complete lesson 1; ≥ 50% reach lesson 3.
- **D7 retention:** ≥ 35% of installs return on day 7.
- **Trial start:** ≥ 20% of onboarded users start trial.
- **Streak health:** median active streak length ≥ 3 days after week 2.

Public-launch phase (first 1,000 paid users):
- **Trial → paid:** ≥ 40%.
- **30-day retention of paid:** ≥ 70%.
- **Paywall impression → trial start:** ≥ 15%.
- **Annual share of paid:** ≥ 65%.
- **Crash-free sessions:** ≥ 99.5%.

Instrument these in PostHog from day one. Funnel by onboarding-answer
cohort so we can learn what predicts conversion and retention.

## Dependencies & Prerequisites

- Apple Developer + Google Play Developer accounts (one-time cost).
- App Store Connect products + Play Console IAP items configured before
  Phase 6.
- Apple Sign-In capability (required if Google Sign-In is offered).
- Privacy policy + Terms of Service drafted (templates fine for v1; real
  lawyer review before public launch).
- Sentry, PostHog, OneSignal, RevenueCat, Supabase accounts created and
  wired.
- Domain + minimal marketing site (enough to host privacy/terms links).
- Core syllabus (30-lesson outline) drafted before Phase 3 starts;
  proposed breakdown:
  - Ch 1 Foundations (5): mise en place, knife safety, tasting as you
    cook, reading the pan, equipment basics.
  - Ch 2 Salt (5): kinds, when, proteins, vegetables, season-taste-adjust.
  - Ch 3 Fat (5): smoke points, oil vs butter, emulsification, rendering,
    fat as flavor carrier.
  - Ch 4 Acid (4): kinds, balance, timing, acid & protein.
  - Ch 5 Heat (6): dry vs wet, Maillard vs caramelization, preheating,
    resting, multi-stage heat, temperature control.
  - Ch 6 Technique (5): sautéing, roasting, braising, pan sauces, layered
    flavor.

## Risk Analysis & Mitigation

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Content volume underestimated | High | High | Lock 30-lesson outline in Phase 2; block Phase 3 on outline sign-off. LLM does first draft; founder edits. |
| Apple rejection on subscription disclosures | Medium | High | Use RC Paywall templates (compliance built in) + reviewer bypass account. Dry-run with Apple's "subscriptions checklist". |
| Mastery algorithm feels too strict or too lax in beta | Medium | Medium | Parameters (`N=4`, `decay=14d`, new/review ratio) live in PostHog flags. Iterate on real data, not hunches. |
| Friends beta reveals the loop isn't compelling | Medium | High | Planned — v1 scope is minimal for precisely this learning. Instrument D1/D7 aggressively so we know fast. |
| Push notifications ignored post-iOS-18 Priority Notifications | High | Low | Personalization + time-of-day learning; don't over-rely on pushes. Email fallback for streak-at-risk (post-v1). |
| EAS Update accidentally ships broken content | Low | High | Preview channel dogfooded before prod; content validator in CI; feature-flag gate for new lessons. |
| Anon→registered data loss on L1 | Medium | Medium | 7-day device-local anon retention; TestFlight tests explicitly cover close-and-reinstall. |

## Resource Requirements

- 1 solo founder (full-time equivalent) for 10–12 weeks to friends-beta.
- Monthly at start: Apple $99/yr, Google $25 one-time, Supabase $0→$25,
  RevenueCat $0, PostHog $0, OneSignal $0, Sentry $0 (dev). Figure
  < $150/mo in infra until real scale.
- No hiring needed for v1. Consider contract designer review of the
  reward-screen animations (days, not weeks).

## Future Considerations

- **Side branches (v2):** vegetarian, Italian, desserts first. Branches
  attach as forks off the existing chapter structure; UI evolves from
  linear path to branching path. Post-v1 AskUserQuestion-style survey
  of beta users to pick first two branches.
- **FSRS scheduler (v2/v3):** swap mastery rule once ReviewLog volume
  supports training. Data model is already compatible.
- **Photo proof for skill claims (v2):** opt-in; storage in Supabase
  Storage; moderation considerations before public launch.
- **Social / friend streaks (v3+):** deliberately out of scope for now.
- **Web companion (v4+):** React Native Web is viable if the app doesn't
  lean hard on native-only APIs. Keep the option open by isolating
  platform-specific code in adapters.
- **LLM short-answer grading, voice, drag-to-match:** hold until usage
  data demands them.
- **Past-lessons index with "tried IRL" markers (v2):** lighter
  replacement for the original skill-claim/journal mechanic, which
  felt bolt-on once the core loop was tested. The user browses
  completed lessons (the index doubles as a review surface for old
  theory cards) and toggles a single "tried IRL" marker per lesson.
  No rating, no reflection note, no separate Skill entity. New
  table: `user_lesson_state(user_id, lesson_id, completed_at,
  tried_irl_at)`, composite PK, RLS by `user_id = auth.uid()`.
  Trigger to formalise: friends-beta users asking "where do I see
  what I've already learned?" or "can I mark what I've cooked?".
- **Cooking knowledge tool (v2/v3):** an in-app, fast-access reference
  layer that surfaces the user's unlocked concepts and skills against
  what they're about to cook. Framed as a personalized cheat sheet that
  grows with their learned content — *not* a planner, recipe generator,
  or shopping-list app (the brainstorm explicitly rejected those
  directions). Trigger to formalize: friends-beta users asking "OK, I
  learned this — now what do I do with it?". Until then, parked.
- **Content backoffice / DB-managed content:** today's bundle lives as
  a single JSON file in-repo and ships via EAS Update, so content
  edits don't require app-store releases. Migrate concepts/lessons/
  quiz_items into Supabase tables (with public-read + admin-write RLS)
  and build a small backoffice (Next.js + Supabase) when one of these
  triggers fires: (a) founder fatigue at editing JSON, (b) hiring a
  non-developer content author, (c) wanting A/B-tested content
  variants per cohort, (d) localisation scales. Schema we ship in
  Phase 2-min maps directly to tables; estimated migration ~50 h
  (~1 week focused).
- **Levels / spiral curriculum (v2):** revisit the same topic at
  increasing depth. Salt → `l_salt_101` (basics) → `l_salt_201`
  (timing & dynamics) → `l_salt_301` (per-protein, per-cut nuance).
  Pedagogically validated (Duolingo crowns, Khan Academy mastery).
  Shape: add `level: 1|2|3` field on `Lesson`; introduce `Topic` as a
  parent grouping lessons that target the same area; concepts can be
  shared across levels (reinforced) or level-specific (new mastery
  target). Mastery stays per-concept — already what we have. Skill
  tree UI fills 3 nodes per topic, one per level. Schema we ship in
  Phase 2-min extends cleanly. Trigger to formalise: a friends-beta
  user finishing a lesson and asking "what's next on this?".

## Documentation Plan

- `README.md`: quickstart, stack, scripts.
- `content/README.md`: authoring workflow, MDX schema, LLM prompt
  recipes.
- `docs/architecture.md`: stack diagram + data model + RLS policy
  overview.
- `docs/learning-engine.md`: mastery rule, session planner, decay
  logic, parameter flags.
- `docs/monetization.md`: paywall placements, trial mechanics,
  entitlement sync, support flows.
- `docs/ops.md`: release process (EAS Update + EAS Submit), analytics
  dashboards, incident playbook.
- `docs/solutions/`: institutional-learnings dump — populate as we ship.
- `CLAUDE.md`: project-local agent conventions (created in Phase 1).

## Open Questions (from brainstorm, now addressed)

- **Skill-tree UI:** linear Duolingo-style path with chapter segments
  chosen for v1. Forward-compatible with side-branch forks in v2.
- **Core syllabus:** draft 30-lesson outline proposed above;
  finalization is a Phase 2 gate.
- **Post-v1 branch priority:** deferred — decided post-beta based on
  user feedback and engagement data.

## Sources & References

### Origin

- **Brainstorm document:**
  [docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md](../brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md).
  Key decisions carried forward: Duolingo-style daily loop, theory→skill
  gate, self-rating + note journal, medium gamification in v1, core
  branch only for v1, accounts from day one, Liven-style subscription,
  adaptive 100% mastery, quiz + shield streak model.

### Research (2026-04-24)

- Expo SDK 55 migration and New Architecture — reactnativerelay.com,
  docs.expo.dev.
- EAS Update, CodePush retirement — appsonair.com, embrace.io.
- Flutter vs React Native for solo devs — yudhiatmadja on Medium.
- Supabase vs Convex 2026 — bertomill on Medium.
- RevenueCat + Expo integration — revenuecat.com/docs.
- PostHog vs Mixpanel vs Amplitude — brainforge.ai.
- Apple EU DMA 2026 fee update — revenuecat.com.
- New App Store fees 2026 — funnelfox.com.
- Expo vs OneSignal push comparison — courier.com.
- Duolingo 2025 product highlights, Time Spent Learning Well, Path
  redesign, streak mechanics — blog.duolingo.com.
- Subscription app benchmarks 2026 — adapty.io, revenuecat.com.
- Onboarding + paywall teardowns (Headspace, Noom) — airbridge.io,
  revenuecat.com, tearthemdown on Medium, appagent.com.
- iOS / Android push notification 2025/2026 — pushwoosh.com,
  airship.com.
- FSRS scheduler, Anki defaults — open-source FSRS repo, Anki docs.
- SpecFlow gap analysis: internal agent run on 2026-04-24.

### AI Attribution

This plan was drafted with AI assistance (Claude Code, Opus 4.7). The
founder owns all product decisions captured here; AI contributions
include synthesizing external research (stack choices, conversion
benchmarks, learning-science patterns), proposing the data model, and
drafting copy. Subsequent edits are expected.
