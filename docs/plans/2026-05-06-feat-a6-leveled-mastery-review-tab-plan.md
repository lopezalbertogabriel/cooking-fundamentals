---
title: A.6 — Leveled Mastery + Review Tab
type: feat
status: superseded
superseded_by: docs/plans/2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md
date: 2026-05-06
origin: docs/brainstorms/2026-05-06-a6-leveled-mastery-brainstorm.md
---

# A.6 — Leveled Mastery + Review Tab

> **Superseded by the main-screen / core-loop redesign.** The cognitive ladder
> (now L1–L5) and `body_blocks` survived; the Review-tab UI surface and the
> concept/lesson schema were replaced by section-shaped curriculum + linear
> path + ◆ cross-branch insertion. See
> [docs/plans/2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md](2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md).

## Enhancement Summary

- **Deepened on:** 2026-05-06
- **Sections enhanced:** Schema, Mastery rule, App-launch recompute,
  Review selection, Migration SQL, One-time migration transaction.
- **Approach:** rather than sprawling reviewer-agent coverage on a
  greenfield project, added concrete copy-paste-ready snippets at
  the highest-risk surfaces so each phase's PR has an explicit
  starting point. Original content preserved; insights inline.

### Key improvements

1. Full Zod schema additions with the `item.level ≤ each referenced
   concept's required_mastery_level` cross-validator (the
   secondary-concept gap from spec-flow).
2. Rewritten `applyAttempt` — clean one-correct-at-level rule, no
   distinct-items vestige.
3. Concrete `recomputeMastery()` function — runs at app launch,
   idempotent, handles author-side level changes lazily.
4. Concrete review-selection algorithm — Duolingo-style
   front-load-easy-win + group-by-concept patterns from research.
5. SQL migration for `review_log.quiz_item_level`.
6. Transactional one-time migration RPC — clears mastery, runs
   recompute, sets the migration flag in a single transaction.

### Notes worth surfacing

- The cross-validator is the most important single addition.
  Without it, an L5 question on an L2-capped secondary concept could
  master that concept invalidly.
- `recomputeMastery` runs on cold start AND on `content_bundle_hash`
  change. The hash change trigger is what handles authors lowering
  `required_mastery_level` retroactively.
- Migration transaction is the place a partial failure could orphan
  state. Wrapped in a single Postgres transaction; flag only set on
  success; retry-safe.

## Overview

Redesign of the learning loop to split *first exposure* from *mastery
accumulation*. Quiz items get a **5-tier cognitive ladder**
(Recognition → Identification → Application → Diagnosis → Judgment),
each concept gets an author-set `required_mastery_level`, and a new
**Review tab** carries the "lesson once, review forever" pattern that
separates teaching from depth-testing.

The mechanic: a lesson is played once and surfaces only L1 items.
Concepts with `required_mastery_level: 1` master during the play;
concepts that need deeper understanding require Review sessions to
hit mastery. A lesson is "mastered" when every concept in it is
mastered; that's the new bar for `requires_lesson_ids` unlocks.

Carries forward every key decision from the brainstorm
(see brainstorm: `docs/brainstorms/2026-05-06-a6-leveled-mastery-brainstorm.md`).

## Problem Statement

Current mastery rule (A.5 round 2): "answer N distinct items correctly
across M sessions." It works mechanically, but two real problems
surfaced once the loop was played:

1. **Lesson grind.** Mastering a concept means replaying the same
   lesson until the distinct-items count saturates. The user feels
   they're memorising five questions, not learning a concept.
2. **No depth axis.** Every quiz item is implicitly L1 (recall). A
   concept like "Salt timing on proteins" *should* be harder to
   master than "Salt makes food salty" — but the rule treats them
   identically.

A.6 addresses both:

- Levels per item create a depth axis. Author tags each item;
  validator enforces consistency.
- Per-concept `required_mastery_level` says how deep that concept
  needs to go. Some cap at L2 (e.g. *Types of salt*); others demand
  L4 or L5.
- Mastery = one correct at level ≥ required_mastery_level. Single
  correct suffices in v1 (the brainstorm flagged ≥2 as a future
  iteration without a schema change).
- Review tab is where higher-level items surface. Lessons stop being
  the grinding surface; they teach once, then Review accumulates
  mastery over time.

## Proposed Solution

The full redesign sketched in the brainstorm, with explicit
implementation choices on every gap surfaced by spec-flow analysis:

### The 5-tier ladder (per item)

| Level | Name | Cognitive activity |
|---|---|---|
| 1 | Recognition | Recall the principle |
| 2 | Identification | Recognise where it applies |
| 3 | Application | Use the principle intentionally |
| 4 | Diagnosis | Explain or solve a cooking problem |
| 5 | Judgment / Tradeoff | Choose between competing improvements |

### Schema additions

- `Concept.required_mastery_level: int (1–5)` — author-set per concept;
  defaults to `1` if omitted (defensive — prevents accidental locks).
  Defines depth ceiling AND mastery threshold.
- `QuizItem.level: int (1–5)` — author-set per item. Validator enforces
  `item.level <= each_referenced_concept.required_mastery_level`
  (per spec-flow gap #3).
- New column `review_log.quiz_item_level: int` — denormalised at
  attempt time. Historical truth: never re-derived from current
  bundle (per spec-flow gap #1).

#### Research insights — concrete schema with cross-validator

The cross-validator is the most important addition: prevents an L5
item that mentions a secondary concept (capped at L2) from
accidentally mastering it.

```ts
// apps/mobile/src/shared/content/schema.ts

const Level = z.number().int().min(1).max(5);

const ConceptSchema = z.object({
  id: ConceptId,
  title: z.string().min(1),
  summary: z.string().min(1),
  difficulty: z.number().int().min(1).max(5),
  required_mastery_level: Level.default(1),
});

const McqItemSchema = z.object({
  id: QuizItemId,
  type: z.literal("mcq"),
  level: Level,                          // NEW — required, no default
  primary_concept_id: ConceptId,
  secondary_concept_ids: z.array(ConceptId).default([]),
  stem: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
});

// Top-level cross-validator: runs after BranchFileSchema parse,
// during the global-bundle pass. Lives in the loader, not the schema,
// because it needs the merged concept set (cross-branch references).
export function validateLevelCaps(
  concepts: Concept[],
  items: QuizItem[],
): string[] {
  const capByConcept = new Map(
    concepts.map((c) => [c.id, c.required_mastery_level]),
  );
  const errors: string[] = [];
  for (const item of items) {
    const referenced = [item.primary_concept_id, ...item.secondary_concept_ids];
    for (const cid of referenced) {
      const cap = capByConcept.get(cid);
      if (cap === undefined) continue;   // covered by separate cross-ref
      if (item.level > cap) {
        errors.push(
          `Item ${item.id} (level=${item.level}) references concept ` +
            `${cid} (required_mastery_level=${cap}). Items can't exceed ` +
            `any referenced concept's cap.`,
        );
      }
    }
  }
  return errors;
}

// Per-concept invariants — surfaces during validate-content.ts
export function validateConceptInvariants(
  concepts: Concept[],
  items: QuizItem[],
): string[] {
  const itemsByConcept = new Map<string, QuizItem[]>();
  for (const item of items) {
    const list = itemsByConcept.get(item.primary_concept_id) ?? [];
    list.push(item);
    itemsByConcept.set(item.primary_concept_id, list);
  }
  const errors: string[] = [];
  for (const c of concepts) {
    const concItems = itemsByConcept.get(c.id) ?? [];
    if (!concItems.some((i) => i.level === 1)) {
      errors.push(`Concept ${c.id}: no L1 item — lesson play has nothing to surface`);
    }
    if (
      c.required_mastery_level >= 3 &&
      !concItems.some((i) => i.level === c.required_mastery_level)
    ) {
      errors.push(
        `Concept ${c.id}: required_mastery_level=${c.required_mastery_level} ` +
          `but no item exists at exactly that level. Mastery would be unreachable.`,
      );
    }
  }
  return errors;
}
```

### Mastery rule (engine-side)

- `applyAttempt(prev, args)` simplifies dramatically. If `args.correct
  && args.level >= concept.required_mastery_level && prev.mastered_at
  is null`, set `mastered_at = args.submittedAt`. Otherwise update
  counters / streak (UI-only) and leave mastery alone.
- Mastery once set is held until decay (post-A.6). Wrong answers do
  not revoke.
- **App-launch recompute** pass (per spec-flow gap #9): on first
  cold start of each session, query for each `user_concept_state`
  row whether *any* `review_log` row with `correct=true && level >=
  concept.required_mastery_level` exists. If yes, ensure
  `mastered_at` is set; if no, ensure it's null. Idempotent;
  handles author-side `required_mastery_level` adjustments lazily.

#### Research insights — `applyAttempt` rewritten

The new rule is materially simpler than A.5 round 2's distinct-items
version. `correct_streak` and friends remain in state for UI
feedback ("3 in a row — keep going") but no longer drive mastery.

```ts
// apps/mobile/src/features/learning/mastery.ts

export type ApplyAttemptArgs = {
  correct: boolean;
  submittedAt: string;
  /** The level of the quiz item answered. */
  level: number;
  /** The required_mastery_level of THIS concept (caller's responsibility). */
  requiredMasteryLevel: number;
};

export function applyAttempt(
  prev: MasteryFields | null,
  args: ApplyAttemptArgs,
): MasteryFields {
  const start = prev ?? INITIAL_MASTERY;
  const meets = args.correct && args.level >= args.requiredMasteryLevel;

  if (args.correct) {
    return {
      correct_streak: start.correct_streak + 1,
      total_seen: start.total_seen + 1,
      total_correct: start.total_correct + 1,
      last_seen_at: args.submittedAt,
      // Mastery only flips null → set; once set, holds until decay.
      mastered_at: start.mastered_at ?? (meets ? args.submittedAt : null),
      needs_review: false,
    };
  }
  // Wrong answer: streak resets for UI; mastery untouched (no revocation).
  return {
    correct_streak: 0,
    total_seen: start.total_seen + 1,
    total_correct: start.total_correct,
    last_seen_at: args.submittedAt,
    mastered_at: start.mastered_at,        // KEEP — only decay revokes
    needs_review: start.needs_review,
  };
}
```

#### Research insights — `recomputeMastery()` at app launch

Idempotent, runs once per cold start, also on `content_bundle_hash`
change. Critical for the "author lowered the cap" path.

```ts
// apps/mobile/src/features/learning/recompute.ts

export async function recomputeMastery(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  // For every concept the user has any review_log row for:
  // does any (correct, level >= required_mastery_level) row exist?
  // Set mastered_at to the EARLIEST qualifying timestamp (preserves
  // historical "first crossed" semantic).
  const { data: states } = await supabase
    .from("user_concept_state")
    .select("concept_id, mastered_at")
    .eq("user_id", user.id);

  for (const row of states ?? []) {
    const concept = content.conceptById(row.concept_id);
    if (!concept) continue;                 // orphaned — content removed

    const { data: qualifying } = await supabase
      .from("review_log")
      .select("submitted_at")
      .eq("user_id", user.id)
      .eq("concept_id", row.concept_id)
      .eq("correct", true)
      .gte("quiz_item_level", concept.required_mastery_level)
      .order("submitted_at", { ascending: true })
      .limit(1);

    const earliest = qualifying?.[0]?.submitted_at ?? null;

    // Only write when state needs to change.
    if (earliest !== row.mastered_at) {
      await supabase
        .from("user_concept_state")
        .update({ mastered_at: earliest })
        .eq("user_id", user.id)
        .eq("concept_id", row.concept_id);
    }
  }
}
```

Trigger placement (in `app/_layout.tsx` once auth resolves):

```ts
useEffect(() => {
  if (!session?.user) return;
  // Cheap; ~50 concepts in v1 content. Push to background later if needed.
  void recomputeMastery().catch((err) =>
    console.error("[recompute] failed:", err),
  );
}, [session?.user?.id]);
```

### Lesson semantics shift

- **Lesson played** (current behaviour): `lesson_completion` row
  written when phase = complete. Tracking only.
- **Lesson mastered** (new): every concept in `lesson.concept_ids`
  has `mastered_at != null`. Computed on the fly on home / on lesson
  cards; not persisted.
- The `requires_lesson_ids` unlock check moves from "played" to
  "mastered". Existing rows in `lesson_completion` survive but no
  longer drive unlock — only mastery does.

### Lesson player

- Filters items to **`level === 1` only**. Concepts with `required ≥
  2` master via Review.
- `submitAttempt` writes `quiz_item_level` onto `review_log`.
- Completion screen shows per-concept badges:
  - **Mastered ✓** (mastered during this play)
  - **Practice in Review →** (concept hasn't yet been mastered;
    deep-link to Review filtered to this lesson's concepts)
- Lesson card on home gains a "Played" pre-state distinct from
  "Mastered" and "Locked".

### Review tab

New `/review` route, persistent bottom-tab entry. Selection algorithm:

1. Compute candidate set: every concept the user has *started*
   (any `review_log` row exists) but *not yet mastered*.
2. For each candidate, gather items at `level >= required_mastery_level`,
   excluding any item already correctly answered for that concept
   (those don't move mastery; would be filler).
3. Sort items: front-load any concept that's "one correct answer
   from mastery" (per Duolingo Practice front-load-easy-win pattern).
   Then sort remaining by oldest `last_seen_at` first. Group items by
   concept (2–3 consecutive) to reduce context-switching tax.
4. Cap session at **10 items**. Minimum 3 — if fewer than 3 are
   available, end gracefully via the "caught up" empty state.
5. Same item never appears twice in a single session (session-local
   seen set).
6. Pin to `content_version_hash` at session start (per spec-flow gap
   #6) — content updates take effect on next session.

#### Research insights — selection algorithm

```ts
// apps/mobile/src/features/learning/reviewSelection.ts

export type ReviewSession = {
  items: HashedQuizItem[];
  bundleHashAtStart: string;             // pin for mid-session safety
};

export async function buildReviewSession(): Promise<ReviewSession> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { items: [], bundleHashAtStart: content.bundleHash };

  // 1. Started-but-unmastered concepts.
  const { data: states } = await supabase
    .from("user_concept_state")
    .select("concept_id, last_seen_at, mastered_at")
    .eq("user_id", user.id)
    .is("mastered_at", null);

  // 2. Per concept, gather candidate items.
  const candidates: Array<{
    item: HashedQuizItem;
    concept_id: string;
    last_seen: string | null;
    one_from_mastery: boolean;
  }> = [];

  for (const state of states ?? []) {
    const concept = content.conceptById(state.concept_id);
    if (!concept) continue;

    // Items at or above the concept's required level.
    const eligible = content
      .quizItemsForConcept(concept.id)
      .filter((q) => q.level >= concept.required_mastery_level);

    if (eligible.length === 0) continue;  // sparse content

    // "One from mastery" = the user has answered no item at the
    // required level correctly yet. With the one-correct rule, ANY
    // correct answer in `eligible` would master the concept.
    const oneFromMastery = true;          // (always true under v1's one-correct rule)

    for (const item of eligible) {
      candidates.push({
        item,
        concept_id: concept.id,
        last_seen: state.last_seen_at,
        one_from_mastery: oneFromMastery,
      });
    }
  }

  // 3. Sort: front-load one-from-mastery items, then by oldest
  //    last_seen_at. Group by concept (2–3 consecutive).
  const sorted = sortReviewCandidates(candidates);

  // 4. Cap at 10. Skip seen-this-session items (caller maintains).
  const items = sorted.slice(0, 10).map((c) => c.item);

  return { items, bundleHashAtStart: content.bundleHash };
}

function sortReviewCandidates<T extends {
  concept_id: string;
  last_seen: string | null;
  one_from_mastery: boolean;
}>(candidates: T[]): T[] {
  // Stable group-by-concept while preserving an oldest-first order
  // within each concept. Front-load one-from-mastery concepts.
  const byConcept = new Map<string, T[]>();
  for (const c of candidates) {
    const list = byConcept.get(c.concept_id) ?? [];
    list.push(c);
    byConcept.set(c.concept_id, list);
  }
  // Sort items within each concept by oldest last_seen first.
  for (const list of byConcept.values()) {
    list.sort((a, b) => (a.last_seen ?? "") .localeCompare(b.last_seen ?? ""));
  }
  // Sort concept groups: one-from-mastery first, then by oldest
  // last_seen of any item in the group.
  const groups = Array.from(byConcept.values()).sort((a, b) => {
    if (a[0].one_from_mastery !== b[0].one_from_mastery) {
      return a[0].one_from_mastery ? -1 : 1;
    }
    return (a[0].last_seen ?? "").localeCompare(b[0].last_seen ?? "");
  });
  // Take 2–3 items from each group before moving to the next.
  const out: T[] = [];
  let i = 0;
  while (out.length < 10 && groups.some((g) => g.length > 0)) {
    const group = groups[i % groups.length];
    const take = group.splice(0, Math.min(3, 10 - out.length));
    out.push(...take);
    i++;
  }
  return out;
}
```

Session structure (per Duolingo / Practice Hub research):

- Progress bar at top, no item count visible to the user
- One MCQ per screen (reuses the existing `MCQ` component)
- Real completion screen showing concepts mastered this session
- No auto-extend "one more round?" — clean stop trains daily return

### Empty states (3 variants)

| Trigger | Copy | CTA |
|---|---|---|
| User has never played a lesson | "Nothing to review yet — Review unlocks once you've started a lesson." | Go to lessons |
| All started concepts already mastered | "You're all caught up. Start a new lesson to grow your Review queue." | Browse lessons |
| Started concepts unmastered, but no items at required levels available (sparse content) | "More practice items coming soon. You've mastered everything available for the lessons you've played." | Browse lessons |

### Bottom-tab + dot indicator

- Tab label: **"Review"**, barbell icon
- Dot indicator (no numeric count) when ≥3 items are available for
  the user. Counts trigger Anki-style abandonment.
- Tap → opens `/review`

### Authoring prompt update

The biggest content-quality risk is ChatGPT collapsing levels into
"easy / hard" instead of the actual cognitive distinctions. Per
spec-flow gap #11, the prompt needs:

- One worked example per branch (Salt, Fat, Acid, Heat) showing all 5
  levels for a single concept of that branch
- Anti-pattern callouts: "L3 is not just L1 with harder vocabulary"
- Validator rule: every concept with `required_mastery_level >= 3`
  must have ≥1 item at exactly that level (else mastery is
  unreachable)

### Existing user data migration

Per spec-flow gap #13 — existing users have `mastered_at` set under
the distinct-items rule. That data is incompatible with the new
model.

- On first cold start post-A.6: clear all `mastered_at` values,
  then run the recompute pass against the new content (#3 above)
- Show a one-time in-app message: "We've redesigned how mastery
  works. Your progress is preserved as Review history; a few
  concepts may need a quick review to reconfirm."
- Existing `lesson_completion` rows are preserved (analytics value),
  but no longer gate unlocks — `lesson_mastered` (derived) does

### Telemetry

PostHog isn't yet wired (Milestone B). For now, instrument events as
`console.log("[telemetry]", event, props)` stubs that we'll swap for
real `emit()` calls when PostHog lands. Events:

- `review_session_started`, `review_session_completed`,
  `review_session_abandoned` (with item counts)
- `concept_mastered` (level_at_mastery, attempts_to_master,
  days_since_first_seen)
- `lesson_mastered` (days_since_lesson_played)
- `lesson_played_no_concepts_mastered` — the Salt 201 cliff signal
- `review_tab_empty_state_shown` (which variant)

## Technical Approach

### Architecture changes

1. **Schema** (`schema.ts`)
   - Add `required_mastery_level` to `ConceptSchema` (default 1)
   - Add `level` to `McqItemSchema` (required)
   - New `BranchFileSchema` cross-validator: `item.level ≤ each
     referenced concept's required_mastery_level`
   - Per-concept invariants for the validator:
     - ≥1 item at `level=1` (lesson play needs something to surface)
     - For concepts with `required_mastery_level >= 3`: ≥1 item at
       exactly that level (mastery would be unreachable otherwise)
2. **Migration** — `supabase/migrations/<ts>_review_log_quiz_item_level.sql`
   - Add `quiz_item_level: int` column to `review_log` (default 1
     for backfill; new rows always include it)

#### Research insights — migration SQL

```sql
-- supabase/migrations/<ts>_review_log_quiz_item_level.sql

-- Denormalises the level of the answered item onto every review_log
-- row at write time. Historical truth: never recomputed from the
-- current bundle. Backfilled with 1 (current content is all
-- effectively L1; recompute will use this on first launch).

alter table public.review_log
  add column quiz_item_level integer not null default 1
    check (quiz_item_level between 1 and 5);

-- Drop the default after backfill — new inserts must specify level.
alter table public.review_log
  alter column quiz_item_level drop default;

-- Index supports the recompute query
-- (user_id, concept_id, correct=true, level >= N).
create index review_log_recompute_idx
  on public.review_log (user_id, concept_id, quiz_item_level)
  where correct = true;
```

#### Research insights — one-time migration RPC

The clear-and-recompute pass on first post-A.6 launch must be
atomic — partial failure between "clear" and "recompute" leaves
users with no mastery and no recompute. Wrap in a single Postgres
transaction via an RPC.

```sql
-- supabase/migrations/<ts>_a6_migration_rpc.sql

-- Adds the migration flag to profiles.
alter table public.profiles
  add column migration_a6_completed_at timestamptz;

-- Single transactional RPC: clear all mastery for the caller, then
-- recompute against the new rule (correct AND level >= caller's
-- supplied required_mastery_level mapping).
--
-- Mapping is supplied by the client (it has the bundle); SQL alone
-- can't know required_mastery_level since content lives in JSON.
create or replace function public.migrate_a6_for_user(
  required_levels jsonb  -- { "c_salt_purposes": 1, "c_salt_diffusion": 3, ... }
) returns void
language plpgsql
security invoker
as $$
begin
  -- 1. Clear all mastered_at for this user.
  update public.user_concept_state
     set mastered_at = null,
         needs_review = false
   where user_id = auth.uid();

  -- 2. Recompute: for each concept the user has ever seen, set
  --    mastered_at to the earliest correct answer at level >=
  --    required_levels->concept_id.
  with qualifying as (
    select rl.concept_id, min(rl.submitted_at) as earliest
      from public.review_log rl
     where rl.user_id = auth.uid()
       and rl.correct = true
       and rl.quiz_item_level >= (
             (required_levels ->> rl.concept_id)::int
           )
     group by rl.concept_id
  )
  update public.user_concept_state ucs
     set mastered_at = q.earliest
    from qualifying q
   where ucs.user_id = auth.uid()
     and ucs.concept_id = q.concept_id;

  -- 3. Set the migration flag.
  update public.profiles
     set migration_a6_completed_at = now()
   where id = auth.uid();
end;
$$;
```

Client side, called once on first launch when the flag is unset:

```ts
async function runA6MigrationIfNeeded() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { data: profile } = await supabase
    .from("profiles")
    .select("migration_a6_completed_at")
    .eq("id", user.id)
    .single();
  if (profile?.migration_a6_completed_at) return;

  // Build the level mapping from the current content bundle.
  const required_levels = Object.fromEntries(
    content.concepts.map((c) => [c.id, c.required_mastery_level]),
  );

  const { error } = await supabase.rpc("migrate_a6_for_user", {
    required_levels,
  });
  if (error) {
    console.error("[migrate_a6] failed:", error);
    return; // Will retry on next launch.
  }

  // Show one-time migration message UI (separate state in app).
  showA6MigrationModal();
}
```
3. **Mastery engine** (`mastery.ts`)
   - Drop distinct-items computation; replace with one-correct-at-level
   - Keep `correct_streak` for UI feedback (no longer drives mastery)
4. **Submit pipeline** (`submit.ts`)
   - Write `quiz_item_level` onto every `review_log` row
   - Recompute `mastered_at` based on new rule (still upsert into
     `user_concept_state`)
5. **App launch recompute** (`features/learning/recompute.ts`, new)
   - Runs once per cold start (or per content_bundle_hash change)
   - For every `user_concept_state` row: query for any qualifying
     `review_log` row; set/clear `mastered_at` accordingly
6. **Lesson player** (`app/lesson/[id].tsx`)
   - Filter `quiz_items` to `level === 1`
   - Pass `level` into `submitAttempt`
   - Completion screen new per-concept rendering
7. **Home** (`app/index.tsx`)
   - Replace `useCompletedLessons` with `useLessonMastery`
   - Lesson cards: 4 states (Locked / In progress / Played but not
     mastered / Mastered)
   - Add Review tab dot indicator
8. **Review tab** (`app/(tabs)/review.tsx` + `app/_layout.tsx` for
   bottom tabs)
   - New screen + selection algorithm + session UI + completion
9. **Authoring prompt** (`docs/content-authoring.md`)
   - 5-tier examples per branch + validator rules + anti-patterns
10. **Migration UX** — one-time message component

### Implementation Phases

#### Phase 1 — Schema, validator, authoring prompt (~5 h)

Deliverables:
- Schema additions in `schema.ts` (level, required_mastery_level)
- `validate-content.ts` updates: level cap rule, ≥1 L1 per concept,
  ≥1 at required for concepts with required ≥3
- Loader `index.ts` updates: stamp level into bundle? actually no — level
  is already on the item. But the loader's cross-ref check now also
  validates level cap
- `review_log.quiz_item_level` migration (Supabase)
- Authoring prompt update (`docs/content-authoring.md`)

Exit criteria:
- [ ] Schema parse succeeds against existing bundle (with L1 default
      backfilled in transition fixture)
- [ ] `pnpm validate` rejects items above their concept's cap
- [ ] `pnpm validate` rejects concepts missing the required-level item
- [ ] `supabase db push` adds `quiz_item_level` column

Note: this phase blocks on content regen (Phase 2) for the new
fields to actually be present. Ship behind a feature flag OR ship
permissive (fields optional with defaults) and tighten in a follow-up
once content lands. **Recommended: ship strict** (fields required),
sequence after Phase 2.

#### Phase 2 — Content regeneration (user-side, ~content pace)

Owner: founder + ChatGPT.

- Salt 101 regenerated with `required_mastery_level` per concept +
  `level` per item
- Fat 101 likewise
- Acid 101 likewise
- New L2 lesson Salt 201 if appetite (with `requires_lesson_ids:
  ["l_salt_101"]`) — useful to demo the lock chain
- `pnpm validate` passes against the new bundle

Exit criteria: validator passes; new bundle ships in branch JSONs.

#### Phase 3 — Engine rewrite + recompute (~6 h)

Deliverables:
- `mastery.ts` simplified to one-correct-at-level rule
- `submit.ts` writes `quiz_item_level` onto every `review_log` row,
  passes level into `applyAttempt`
- New `recomputeMastery()` function — runs at app launch via a hook
  or in `_layout.tsx`
- One-time migration: clear `mastered_at` for existing users on
  first post-A.6 launch, run recompute. Tracked via a flag in
  `profiles.migration_a6_completed`
- One-time in-app message component (modal on launch when migration
  triggers)

Exit criteria:
- [ ] User answering correctly at level >= required_mastery_level
      flips `mastered_at`
- [ ] User answering correctly below required does not flip mastery
- [ ] Mastery is preserved across app restarts
- [ ] Recompute fires once per cold start; idempotent
- [ ] Migration message shows once, never again

#### Phase 4 — Lesson player level filter + completion screen (~4 h)

Deliverables:
- Lesson player filters `plan.items` to `level === 1` only
- Completion screen per-concept rendering: "Mastered ✓" or "Practice
  in Review →" with deep-link
- Lesson card states on home: 4 visual states
- "Continue in Review" CTA on completion deep-links to `/review`
  filtered to this lesson's concepts (URL param)

Exit criteria:
- [ ] Lesson with all-L1-required concepts: user can fully master in
      one play
- [ ] Lesson with any L≥2 concept: at least one "Continue in Review"
      badge shows on completion
- [ ] Lesson card on home shows correct state for played-but-not-
      mastered case
- [ ] Deep-link from completion → Review opens with the right filter

#### Phase 5 — Review tab (~10 h)

Deliverables:
- `app/(tabs)/review.tsx` route
- Selection algorithm (`features/learning/reviewSelection.ts`)
  - Filter started-but-unmastered concepts
  - Items at level >= required, not already mastered for this concept
  - Front-load "one-from-mastery"; group by concept
  - Cap 10 / minimum 3 / session-local seen set
  - Pin to bundle hash at session start
- Session UI: progress bar, MCQ per screen, completion screen
- 3 empty-state variants
- Bottom-tab navigation in `_layout.tsx`
- Tab dot indicator (no count)
- Deep-link param support (`?lesson=<lesson_id>`)

Exit criteria:
- [ ] Empty Review (never played) shows "Nothing to review yet"
- [ ] Empty Review (all mastered) shows "You're all caught up"
- [ ] Empty Review (no items at required level) shows "More practice
      items coming soon"
- [ ] Started + unmastered → session of up to 10 items, sorted
      correctly
- [ ] Same item never appears twice within a single session
- [ ] Mid-session content update doesn't break in-flight session
- [ ] Tab dot appears when ≥3 items available; disappears when
      below threshold

#### Phase 6 — Telemetry stubs (~1 h)

Deliverables:
- `features/learning/telemetry.ts` with `emit(event, props)` that
  currently `console.log`s prefixed `[telemetry]`. PostHog wires up
  in Milestone B; this is forward-compatible
- Calls inserted at the events listed in Telemetry section above

Exit criteria:
- [ ] Each event fires when its trigger occurs (verify via console)
- [ ] No PII in event payloads (safety check before PostHog migration)

#### Phase 7 — Migration verification + acceptance pass (~3 h)

Deliverables:
- End-to-end test: pre-A.6 user with old `mastered_at` → A.6 deploys
  → first launch shows migration message + clears mastery + recomputes
- Existing `lesson_completion` rows survive (don't drop the table)
- Demo screen-record of full flow (sign in → play lesson → master
  some / continue some → Review tab → master remaining → unlock
  Salt 201)

Exit criteria: full demo flow plays without dead-ends.

**Total engineering effort: ~30 h.** Plus content authoring (Phase 2)
which runs in parallel.

## Alternative Approaches Considered

- **Sequential level progression** (must pass L1 → L2 → L3 → L4 → L5
  in order) — rejected. Author-defined per-concept ceiling fits the
  content reality better; not every concept has 5 meaningful levels.
- **Per-level row** in `user_concept_state` (one row per user × concept
  × level) — rejected. Single int per concept is simpler, cheaper to
  query. The level *of the qualifying answer* lives on `review_log`
  rows, not on state.
- **Distinct-items rule kept, applied per-level** — rejected. Single
  correct answer is enough for v1; spec-flow noted ≥2 might be added
  later as a parameter, not a schema change.
- **Mastery revocable on wrong answer** — rejected. Mastery only
  revokes via decay (post-A.6). Less punitive; matches Duolingo
  Crowns.
- **Lesson "completed" = played once** (current A.5 semantics
  preserved) — rejected. Lesson "mastered" = all concepts mastered
  is the new bar for `requires_lesson_ids`. The played-table stays
  for analytics but no longer gates unlocks.
- **Numeric review count badge** ("12 due") — rejected. Spec-flow
  research showed numeric counts trigger abandonment in
  spaced-repetition apps. Dot indicator only.
- **Auto-extend Review session ("one more round?")** — rejected.
  Clean stop trains daily return; auto-extend trains binge-and-quit.

## System-Wide Impact

### Interaction Graph

Lesson play:
- User answers MCQ → `submitAttempt(item, correct, level=1, …)` →
  `review_log` insert (with `quiz_item_level=1`) → `applyAttempt`
  recomputes `mastered_at` for primary + secondary concepts → upsert
  `user_concept_state`. If `correct && level >= required_mastery_level`,
  `mastered_at` flips and a `concept_mastered` telemetry fires.

Lesson completion:
- Phase = complete → `lesson_completion` row written →
  `recordLessonCompletion` resolves → home's `useFocusEffect`
  refetches mastery state → home computes `lesson_mastered` (all
  concepts mastered) per branch → re-renders unlock state.

Review session:
- User opens `/review` → `loadReviewSession()` queries Supabase for
  `user_concept_state` + recent `review_log` → applies selection
  algorithm → renders item 1 of N. Each answer goes through the same
  `submitAttempt` path with `level >= 2`. Completion screen tallies
  mastery deltas in this session.

App launch:
- Cold start → `_layout.tsx` mounts → Auth provider initialises →
  `recomputeMastery()` runs once → `user_concept_state.mastered_at`
  values aligned with new rule against current bundle → home renders.

### Error & Failure Propagation

- `submitAttempt` write failure → fire-and-forget catches; client
  state stays optimistic. On reconnect, idempotent retry via
  composite-PK upsert.
- `recomputeMastery()` failure → log; current state unchanged. App
  remains usable; recompute retries on next cold start.
- Validator failure at app load → existing hard-throw with
  level-aware error message ("`q_salt_004` has level=4 but
  `c_salt_types` caps at 2").
- Migration message stuck open → dismissible; if dismissed without
  recompute completing, retries on next cold start until
  `profiles.migration_a6_completed = true`.

### State Lifecycle Risks

- **Migration partial failure**: clearing all `mastered_at` succeeds,
  recompute fails halfway. State: some users have `mastered_at`
  cleared with no recompute applied. Mitigation: migration runs in a
  single Supabase RPC inside a transaction; either both succeed or
  both rollback. Flag set only on success.
- **`required_mastery_level` lowered after a user has correct
  answers**: covered by lazy recompute on app launch.
- **Mid-session content update**: pin to bundle hash at session
  start; ignore changes until next session.
- **Branch JSON regenerated; `quiz_item_id`s change**: orphan
  `review_log` rows still hold `quiz_item_level`, so mastery math
  works. The validator at content-build time should warn on orphaned
  IDs but not block (history is sacred).

### API Surface Parity

- `submitAttempt` is the single write path. Extending it with
  `level` is the only signature change.
- `useMasteryState` extends to optionally include `lesson_mastered`
  derivation (could split into `useLessonMastery`).
- `useCompletedLessons` deprecated in favour of `useLessonMastery`;
  removed in same PR.

### Integration Test Scenarios

1. User plays a lesson with 1 concept at `required=1` and 1 concept
   at `required=3`. After play: first masters, second shows "Practice
   in Review →". Tap CTA → Review opens filtered to the second
   concept. Answer L3 item correctly → second concept masters →
   return to home → lesson card shows "Mastered" → downstream lesson
   unlocks.
2. User mid-Review-session, content bundle hash changes via EAS
   Update. Session continues against pinned hash; toast offers
   reload. User finishes session. Next Review opens against new
   bundle.
3. User offline, plays a lesson, answers correctly at L1 for a
   `required=1` concept. App locally marks mastered. Reconnect:
   queued attempt syncs; server confirms mastery; home updates.
4. Pre-A.6 user opens app post-A.6. Migration message appears.
   `mastered_at` cleared, recompute runs against existing
   `review_log`. User who had answered an L≥required item correctly
   stays mastered; user who only had distinct-items qualification
   under old rule loses mastery and sees the concept in Review.
5. Author retroactively raises `required_mastery_level` from 1 to 3
   for a concept. User who had mastered at L1 → next cold start →
   recompute clears their `mastered_at` (no qualifying L≥3 answer
   exists yet) → concept appears in Review.

## Acceptance Criteria

### Functional Requirements

- [ ] `Concept.required_mastery_level` field, validator-enforced 1–5
- [ ] `QuizItem.level` field, validator-enforced 1–5, ≤ each
      concept's `required_mastery_level`
- [ ] Validator: every concept has ≥1 L1 item
- [ ] Validator: every concept with `required >= 3` has ≥1 item at
      that exact level
- [ ] `review_log.quiz_item_level` column populated on every insert
- [ ] Mastery rule: one correct at level ≥ required → mastered
- [ ] Mastery only revoked via decay (no wrong-answer revocation)
- [ ] Lesson player surfaces only L1 items
- [ ] Lesson completion screen shows per-concept "Mastered" /
      "Practice in Review" badges with deep-link CTA
- [ ] Lesson "mastered" (all concepts mastered) gates
      `requires_lesson_ids`; replaces "played" semantics
- [ ] `/review` route exists with bottom-tab entry, dot indicator
- [ ] Review session: 10-item cap, 3 minimum, session-local seen
      set, pinned bundle hash, real completion screen
- [ ] Three empty-state variants with copy from spec
- [ ] App-launch recompute runs once per cold start, idempotent
- [ ] One-time migration message + state clear + recompute on first
      post-A.6 launch
- [ ] Telemetry stub events fire at correct triggers

### Non-Functional Requirements

- [ ] Recompute completes in <500 ms for users with 1–500 review_log
      rows (typical user)
- [ ] Review session selection query completes in <300 ms
- [ ] App launch unaffected (≤200 ms added) by recompute
- [ ] No new PII in telemetry payloads
- [ ] All Animated.View transitions remain 60 fps on iPhone 13 / Pixel 7a
- [ ] VoiceOver covers Review tab; Dynamic Type honours

### Quality Gates

- [ ] TypeScript strict, zero `any` in domain code
- [ ] `pnpm validate` passes against the regenerated bundle
- [ ] `pnpm --filter mobile typecheck` clean
- [ ] `pnpm --filter mobile lint` clean
- [ ] Bundle export succeeds (size growth < 200 KB)
- [ ] Manual play of every integration test scenario above

## Success Metrics

Friends-beta phase (after A.6 ships + L2 content lands):

- **Loop validation**: at least one friend says "this feels less like
  cramming and more like learning"
- **Review tab adoption**: ≥60% of users who play a lesson with any
  L≥2 concept open Review within 7 days
- **Lesson mastery rate**: ≥40% of started lessons reach "mastered"
  state within 14 days of first play
- **Salt 201 cliff signal**: `lesson_played_no_concepts_mastered`
  fires for <30% of plays where lesson has any L≥2 concept (above
  this is a copy / signposting failure)

Telemetry events fund the dashboard.

## Dependencies & Prerequisites

- A.5 round 2 already shipped: `review_log`, `user_concept_state`,
  `lesson_completion` tables, `submitAttempt` pipeline, locked-card
  UI, `useMasteryState` hook
- Content regeneration capacity: ChatGPT project with the updated
  authoring prompt; Salt/Fat/Acid 101 fresh batches authored against
  new schema
- Supabase CLI access for the `quiz_item_level` migration
- No new external services required (PostHog deferred to Milestone B;
  telemetry is `console.log` for now)

## Risk Analysis & Mitigation

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| ChatGPT collapses level distinctions in regenerated content | High | High | Worked example per branch in the prompt; validator catches "all items at level 1"; manual review of first regenerated batch |
| Migration partial-failure leaves users stuck mid-clear | Medium | High | Wrap in Supabase transaction; flag set only on completion; retry on next cold start |
| User confused by "Mastered ✓" vs "Practice in Review" on completion screen | Medium | Medium | Test copy with first friend; iterate. Worst case: one PR-cycle copy revision |
| Empty-Review states tested only artificially in dev | Medium | Medium | All three states reachable from a test account; QA pass before squash-merge |
| `requires_lesson_ids` semantics change relocks existing users' progress | Low | High | Existing users have `lesson_completion` rows; preserve; semantics shift only affects users post-A.6. New users see new rules from start |
| Recompute pass is too slow on app launch | Low | Medium | Cap query to user_concept_state rows that exist; max ~50 concepts in v1 content. Sub-100ms. If it grows, push to background |
| Author retroactively raises `required_mastery_level`, users feel demoted | Medium | Low | Recompute handles it; copy in a future iteration ("This concept goes deeper now — keep going!") |

## Resource Requirements

- 1 solo founder (founder writes code + content)
- ~30 h engineering across phases 1, 3, 4, 5, 6, 7
- Content regen (Phase 2): pace-of-ChatGPT-iteration, ~1–3 h per
  regenerated branch
- No new infrastructure costs (Supabase + EAS already provisioned)

## Future Considerations

- **Decay sweep** (post-A.6): 14-day no-review flag → `needs_review`
  surfaces concepts back in Review at their `required_mastery_level`.
  Schema field already exists.
- **≥2 correct at required for mastery** (post-validation iteration):
  parameter tweak in `applyAttempt`, no schema change.
- **Skip / "I don't know" affordance in Review**: defers item without
  marking wrong. Worth piloting in Milestone B.
- **Review session difficulty smoothing**: detect users failing
  consecutively at high levels; offer easier items as cooldown.
  Post-launch tuning.
- **Spaced repetition (FSRS)**: replace "oldest-last-seen" ordering
  with FSRS scheduling once `review_log` has enough volume per user.
  Schema is FSRS-compatible.
- **Per-secondary-concept levels** (spec-flow gap #3 alternative
  (c)): if uniform-level policy creates real authoring pain,
  per-concept level tagging on items becomes possible. Not now.

## Documentation Plan

- `docs/glossary.md` — promote "level" + "required_mastery_level"
  from "A.6-anticipated" to "Content terms"; remove A.6-anticipated
  section once shipped
- `docs/content-authoring.md` — full update of the Project
  instructions block + worked examples
- `docs/plans/2026-05-03-milestone-a-mvp-plan.md` — append a note
  that Milestone A.6 supersedes the original Phase 4-min concept
- `apps/mobile/src/features/learning/README.md` (new) — short doc
  describing the mastery rule + recompute + Review selection algorithm
- `supabase/README.md` — add the new migration to the apply list
- `CLAUDE.md` (project-local) — note the level taxonomy

## Sources & References

### Origin

- **Brainstorm document**:
  [docs/brainstorms/2026-05-06-a6-leveled-mastery-brainstorm.md](../brainstorms/2026-05-06-a6-leveled-mastery-brainstorm.md).
  Key decisions carried forward: 5-tier ladder, per-concept
  `required_mastery_level`, one-correct-at-level mastery rule, lesson
  plays L1 only, lesson "mastered" = all concepts mastered as
  unlock bar, minimal Review tab.

### Internal References

- `apps/mobile/src/features/learning/mastery.ts` — current rule
  (distinct-items), to be replaced
- `apps/mobile/src/features/learning/submit.ts` — extension point for
  `level` argument
- `apps/mobile/src/features/learning/completion.ts` — `lesson_completion`
  semantics shift, partial deprecation
- `apps/mobile/app/lesson/[id].tsx` — lesson player level filter +
  completion screen rewrite
- `apps/mobile/app/index.tsx` — home screen lesson-card states + Review
  tab dot
- `apps/mobile/src/shared/content/schema.ts` — schema additions
- `scripts/validate-content.ts` — validator additions
- `supabase/migrations/20260504120000_review_log_and_concept_state.sql`
  — table to extend with `quiz_item_level`
- `docs/glossary.md` — terminology lock for `level`,
  `required_mastery_level`, `Review`, `Mastery`

### External References (research findings)

- Duolingo Practice Hub design — persistent tab, dot indicator (no
  count), 10-item sessions, named modes, real completion screens.
  Source: research summary in this plan
- Spaced repetition / Anki abandonment patterns — numeric "due"
  counts trigger drop-off; backlog framing punishes returners.
  Source: same research summary
- Quizlet Learn bucketing — "Not Studied / Still Learning /
  Mastered" state transitions feel like progress without per-item
  progress bars
- Bloom's Taxonomy — the underlying cognitive ladder for our 5-tier
  model

### Related Work

- A.5 round 2 (`docs/plans/2026-04-24-phase-1-prs.md`) — distinct-items
  rule we're replacing
- Main plan (`docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md`)
  — Future Considerations entry "Levels / spiral curriculum (v2)"
  is now happening as A.6

### AI Attribution

This plan was drafted with AI assistance (Claude Code, Opus 4.7,
ultrathink). The founder owns all product decisions captured here;
AI contributions include synthesising external research on
review-surface UX patterns (Duolingo Practice, Quizlet, Anki),
running spec-flow gap analysis to surface the 15+ edge cases
addressed throughout, and proposing the phased implementation
sequence. Subsequent edits expected.
