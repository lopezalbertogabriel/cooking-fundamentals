---
title: A.6 — Leveled Mastery + Review Tab
type: brainstorm
status: active
date: 2026-05-06
origins:
  - docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md
  - docs/plans/2026-05-03-milestone-a-mvp-plan.md
---

# A.6 — Leveled Mastery + Review Tab

## What we're building

A redesign of the learning loop that splits *first exposure* from
*mastery accumulation*:

- **Quiz items get a `level` field (1–5)** — a Bloom's-style ladder
  applied to cooking knowledge:
    1. **Recognition** — recall the principle
    2. **Identification** — recognise where it applies
    3. **Application** — use the principle intentionally
    4. **Diagnosis** — explain or solve a cooking problem
    5. **Judgment / Tradeoff** — choose between competing improvements
       or constraints
- **Lessons surface only level-1 (Recognition) items** during the
  in-lesson quiz. The lesson is for first exposure, not depth.
- **A new Review tab** surfaces higher-level items for concepts the
  user has started but not yet mastered.
- **Each concept has a `required_mastery_level`** (author-set, 1–5).
  Mastery isn't a uniform "pass all five levels" — it's "reach the
  level this concept needs to be considered understood." Some
  concepts (e.g. *Types of salt*) cap at L2 (Identification);
  others (e.g. *Salt for rich sauces*) demand L5 (Judgment).
- **Mastery = one correct answer at `required_mastery_level`** (or
  any level above it — answering harder demonstrates lower).
- **Lesson "mastered" = every concept in the lesson is mastered**.
  This is the bar for unlocking downstream lessons via
  `requires_lesson_ids`.

The shape: a user plays a lesson once, encountering L1 questions.
Concepts with `required_mastery_level: 1` may master immediately.
Harder concepts require visits to the Review tab to see and answer
items at their required level. Once every concept in a lesson is
mastered, the lesson is "mastered" and downstream lessons unlock.

## Why this approach

- **Eliminates the lesson-grind feel.** A lesson is played *once* —
  the same five questions don't loop until you "master" by
  attrition. Mastery accumulates separately, in Review, over time.
- **Maps to actual cognitive depth.** Bloom's Taxonomy underpins it.
  Memorising the answer to one L1 question doesn't fake mastery of a
  concept whose `required_mastery_level: 3+` — the user has to face
  Application, Diagnosis, or Judgment items they haven't seen.
- **Honors content reality.** Some concepts don't have natural depth
  (*"there are different types of salt"* — L1 and you're done).
  Author sets the ceiling; the system respects it.
- **Reuses A.5 round 2 plumbing.** `lesson_completion` is replaced
  by derived "lesson mastered" computed from `user_concept_state`.
  The distinct-items mastery rule we shipped becomes the v2 building
  block when the pass-bar moves from "1 correct" to "N distinct
  correct" later.
- **Sets up Milestone B's planner naturally.** Today's "minimal"
  Review tab (next-level items, oldest first) is the seed of a real
  spaced-repetition planner; the data model already supports it.

## Key decisions

### Schema additions
- **`Concept.required_mastery_level: 1–5`** — author-set per concept.
  Defines both the depth ceiling for authored items AND the threshold
  for a concept to be considered mastered.
- **`QuizItem.level: 1–5`** — author-set per item, named per the
  five-tier ladder (Recognition / Identification / Application /
  Diagnosis / Judgment). Items above a concept's
  `required_mastery_level` shouldn't exist (validate enforces).

### Mastery model
- **Sequential progression is dropped.** Each concept has its own
  required_mastery_level; the user just needs ≥1 correct answer at
  that level (or higher) for mastery.
- **One correct = mastered** for v1. Future iteration may require
  ≥2 correct for harder concepts; that's a parameter tweak, not a
  schema change.
- **Mastery only revokes via decay.** A wrong answer at level N for
  an already-mastered concept doesn't un-master. The 14-day decay
  sweep (post-A.6) is the only path back to "needs review."

### Lesson behavior
- **In-lesson quiz: strictly L1 items.** Lesson is first exposure;
  Review handles depth.
- **Concepts with `required_mastery_level: 1`** can master during
  the lesson play (one correct L1 answer suffices).
- **Concepts with `required_mastery_level: 2+`** can't fully master
  during the lesson — they need Review sessions. The lesson play
  still surfaces L1 (Recognition) questions for those concepts so
  the user gets a basic-grasp check, but mastery itself happens
  later in Review.

### Lesson unlock (`requires_lesson_ids`)
- **Bar = prereq lesson "mastered"**, defined as: every concept in
  the prereq lesson has `mastered_at != null`.
- Computed on the fly from `user_concept_state`; no separate
  "lesson mastered" table.
- For demo content, Salt 101's concepts will have
  `required_mastery_level: 1` so a single in-lesson play unlocks
  Salt 201 — keeps the demo demoable.

### Review tab
- **Scope: minimal.** For each concept the user has started but not
  yet mastered, surface items at the concept's
  `required_mastery_level` (or above), ordered by oldest-last-seen
  first. Cap at ~10 items per session.
- **Lives at `/review` route.** Home screen surfaces a "X items
  ready" badge linking there (only when > 0).
- **Empty state**: "Nothing to review yet — play a lesson first" or
  "Everything mastered — back later when items decay."
- **Real session planner is post-A.6.** Mixed new/review,
  spaced-repetition intervals, etc. — Milestone B+.

### Authoring constraints
- **Flexible per concept.** Author decides how many items per level
  based on what's interesting and what the concept supports. Some
  concepts may have just 2 L1 + 1 L2; others might be 4 L1 + 2 L2
  + 2 L3 + 1 L4 + 1 L5.
- **Every concept must have ≥1 L1 item.** Lesson play needs
  something to surface for every concept in the lesson, even if the
  concept's `required_mastery_level: 3`.
- **No items above `required_mastery_level`.** If
  `required_mastery_level: 2`, no L3 / L4 / L5 items for that
  concept exist. Validate enforces.

### Existing content
- **Regenerate the whole bundle.** Salt 101, Fat 101, Acid 101 get
  rewritten via ChatGPT against the new schema (level + required
  level). The current 24 quiz items are demo-stage; not worth
  re-tagging by hand when fresh leveled content is straightforward.

### State shape
- **Single int per (user, concept).** `user_concept_state.mastered_at`
  is the existing field; it now sets the moment any correct answer
  at level ≥ `required_mastery_level` lands. Other tracking
  (`correct_streak`, distinct-items counts) stays in place for UI
  feedback but doesn't drive mastery anymore.

## Open questions

(All key decisions above are resolved; nothing blocking. Implementation
choices below are intentionally deferred to `/ce:plan`.)

- Exact home-screen surface for the Review tab: bottom-tab? top
  badge? floating button? — UI design call, deferrable to plan.
- How does the Review tab handle a concept whose
  `required_mastery_level` is 4 or 5 but the user hasn't seen any
  items yet at that level (still "started" only by virtue of the
  lesson play surfacing L1)? Probably: surface items at
  `required_mastery_level` directly, since that's what's needed to
  master.
- Should the lesson player visualise per-concept *progress* on the
  completion screen (e.g. "Salt purposes — mastered ✓ in lesson",
  "Salt diffusion — go to Review to master")? Probably yes; design
  detail.
- Decay parameters and the daily decay-sweep Edge Function — still
  deferred (per main plan), unchanged by A.6.

## Next steps

Run `/ce:plan` to turn this into an implementation plan. The plan
should cover:

- Schema additions (`Concept.required_mastery_level`, `QuizItem.level`)
- Validate updates (level cap enforcement, ≥1 L1 item per concept)
- Mastery rule simplification (one-correct-at-level path; existing
  distinct-items path becomes vestigial or removed)
- Lesson player level filter
- `lesson_completion` table fate (drop in favor of derived
  "all-concepts-mastered" computation)
- Review tab implementation (route, screen, item-selection logic,
  home badge)
- Authoring prompt updates (`docs/content-authoring.md`) — level
  examples per tier, ≥1 L1 per concept rule, no-items-above-cap rule
- Content regeneration plan — Salt/Fat/Acid 101 fresh batches with
  the new schema
