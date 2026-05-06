# Glossary

Single source of truth for terminology used across the codebase, the
authoring prompt, and conversations between humans and AI assistants
working on this project. When in doubt, check here first; if a term
is missing, add it.

## Content terms

### Branch
A top-level topic, the highest level of content grouping. The four
core principles — **Salt, Fat, Acid, Heat** — are branches, and
specialised tracks added later (Vegetables, Eggs, Fish, Spices,
Bread, Desserts, …) are also branches. Each branch is one JSON file
under `apps/mobile/src/shared/content/branches/<branch>.json`.

- **Identifier**: `branch_id` — lowercase enum (`salt`, `fat`, …)
- **User-facing name**: the branch's `title` field (e.g. "Salt")
- **Schema**: `BranchFileSchema` (per file), the merged set lives in
  `ContentBundleSchema`
- **Don't call it**: a *track* (we settled on branch); a *pillar*
  or *principle* (those are informal references, not data terms)

### Chapter
A subdivision within a branch. One branch may eventually contain
multiple chapters (e.g. Salt → "Salt Foundations", "Salt and
Proteins"). Today there's typically one chapter per branch.

- **Identifier**: `chapter_id` — `ch_<topic>` (e.g. `ch_salt`)
- **Lives in**: the parent branch's JSON file, in the `chapters` array

### Concept
An atomic, learnable idea. "Salt suppresses bitterness", "Maillard
requires temperature ≥ 140 °C", "Acid balances richness". Each
concept is the unit of mastery — users become mastered or not at the
concept level, not the lesson level.

- **Identifier**: `concept_id` — `c_<branch>_<idea>`
  (e.g. `c_salt_purposes`)
- **Carries**: title, summary (plain text, ~280 chars), difficulty
  (1–5)
- **Don't call it**: a *fact*, a *rule*, or a *topic*. "Topic" is
  reserved for branches in casual conversation but isn't a code term

### Lesson
A taught sequence — an intro, theory cards (one per concept in
`concept_ids`), then a quiz. One concrete piece of course material
that a user "plays" in the Lesson Player.

- **Identifier**: `lesson_id` — `l_<branch>_<level><suffix>`
  (e.g. `l_salt_101`)
- **Carries**: title, intro, ordered `concept_ids`, optional
  `requires_lesson_ids` for prereqs
- **Don't call it**: a *unit*, a *module*, a *course*. The casual
  "course material" is fine in prose; the data term is "lesson"

### Quiz item (or just *item*)
A single test of a concept. The structure varies by `type` (currently
only `mcq`); for MCQ it's a stem + four options + correct index +
explanation. Every item has a `primary_concept_id` (the concept it
mostly tests) and optional `secondary_concept_ids` (concepts it
also reinforces).

- **Identifier**: `quiz_item_id` — `q_<concept>_<angle>`
  (e.g. `q_salt_timing_steak_30min`)
- **Code/schema name**: `quiz_item` / `QuizItem` / "item"
- **User-facing name**: **"question"** (UI says "Question 3 of 8" —
  this is the only place the dual terminology is intentional)
- **Don't call it**: a *quiz* (a quiz is a *collection* of items, not
  a single one); a *test* (too generic)

## State terms

### Session
One play-through of a lesson. A fresh UUID is generated when the user
opens a lesson; that `session_id` is stamped onto every `review_log`
row from that play. Different plays → different sessions. The mastery
rule's "across at least M sessions" condition uses these.

### Attempt
One quiz-item answer event. When the user taps an option, an
**attempt** is logged. Each attempt has a client-generated
`attempt_id` (UUID) for idempotent retries.

- **Schema**: `review_log` row, composite PK on
  `(attempt_id, concept_id)` so an attempt that reinforces multiple
  concepts becomes multiple rows but only one *logical* attempt
- **Idempotency**: retries on network failure replay the same
  `attempt_id`; the upsert `ignoreDuplicates` and is a no-op

### Review log
The append-only history of every attempt across every user, every
lesson, every concept. Source of truth for mastery computation.
Never updated, never deleted (RLS enforces).

### Mastery
A user's demonstrated understanding of a concept. **Currently**: the
user has answered N distinct quiz items correctly (where "correctly"
means the most-recent attempt for that item is correct), across at
least M distinct sessions. **Post-A.6**: same rule applied per
*level*, with concept "mastered" when the user passes the highest
level.

- **Stored on**: `user_concept_state.mastered_at` — the timestamp
  when the threshold was first crossed. Doesn't update on subsequent
  qualifying answers (it's a historical marker, not a freshness
  signal — `last_seen_at` is the freshness signal)
- **Cleared by**: a wrong answer (concept un-masters; the user must
  re-earn it) and by the 14-day decay sweep (sets `needs_review`)
- **Don't call it**: *graduated* (Anki's term), *known*, *passed*

### Streak
Count of consecutive correct answers, currently per (user × concept).
**Kept for UI feedback only** ("Streak 3 — keep going") since the
move to distinct-items mastery in A.5 round 2. Resets on any wrong
answer for that concept.

### Completion
A lesson has been *finished* (the user reached the "complete" phase
in the player and the score screen rendered). Tracked in the
`lesson_completion` table (composite PK `(user_id, lesson_id)`).

- **Used for**: computing unlock state. A lesson with non-empty
  `requires_lesson_ids` is locked until every prereq has a
  completion row
- **Idempotent**: replaying a lesson doesn't write a new completion
  row (composite-PK upsert with `ignoreDuplicates`)
- **Don't conflate with**: mastery. You can complete a lesson
  without mastering its concepts. You can master concepts without
  completing the lesson (theoretically — the Review tab will be
  exactly this path)

## A.6-anticipated terms (tentative until the brainstorm)

### Level
A *depth tier* on quiz items, designed to test increasing cognitive
levels (loosely Bloom's Taxonomy):

1. **Direct** — recall, identification, definition
2. **Application** — apply the concept in a familiar context
3. **Troubleshooting** — diagnose what went wrong, given a scenario
4. **Edge case / review** — boundary conditions, atypical situations,
   judgement calls

The lesson player surfaces only level-1 items during in-lesson quizzes.
Levels 2–4 surface in the **Review** session.

### Review (a.k.a. "review session")
A separate post-lesson surface where items the user hasn't yet
mastered are surfaced at the next level they haven't passed. Distinct
from a *lesson*: lessons are first exposure, reviews are where
mastery accumulates over time. Likely lives at `/review` route.

### Pass (a level)
A user has *passed* level N for a concept when they've satisfied the
distinct-items mastery rule using items at that level. Mastery =
passed level 4. Definitions for state shape (per-level row vs single
`highest_level_passed` int) settle in the brainstorm.

## Architecture / dev terms

### Bundle
The merged in-memory content the app holds at runtime. Built by the
loader from every branch JSON file (`BRANCH_FILES`), validated
against `ContentBundleSchema`, with `branch_id` stamped onto each
item during merge.

### Branch file
A single JSON file under `branches/<branch>.json`. Authoring unit —
one ChatGPT batch produces or extends one branch file. Validated
against `BranchFileSchema`.

### Schema
The Zod definitions in
`apps/mobile/src/shared/content/schema.ts`. Source of truth for
content shape; the validator and the runtime loader both parse
against these.

### Version hash
A deterministic FNV-1a hash on each quiz item and concept, computed
at app load from the canonical-sorted JSON of that item. Stamped
onto every `review_log` row at write time so mastery math stays
correct when content is edited (old rows reference the old hash;
new rows reference the new one).

### Validate
The CLI script `pnpm validate`. Runs per-file `BranchFileSchema`
parsing, then merged `ContentBundleSchema` parsing, then
cross-references (concept ids referenced in lessons + quiz items
must exist), then lesson-dependency cycle detection. Surfaces all
errors before exit, so a single fix pass can address them all.

### RLS
Row-Level Security — the Postgres mechanism Supabase uses for
authorization. Every user-facing table has policies like
`auth.uid() = user_id`, so the client SDK can talk to the DB
directly without a custom API server.

### Edge Function
A Deno/TypeScript serverless function deployed to Supabase. Used
when SQL alone isn't enough — e.g. RevenueCat webhook receivers,
daily scheduled jobs, calls out to third-party APIs.

## User-facing screen names

### Home
The first screen after sign-in. The branch grid (one card per
branch) plus mastery summary. Tap a branch's lesson button to enter
the Lesson Player.

### Lesson Player
The `/lesson/[id]` route. State machine: **intro → theory cards →
quiz → complete**. One play = one session.

### Review
*(A.6)* The `/review` route. Surfaces items at the user's next-level
threshold for concepts they've started but not mastered.

### Kitchen Sink
Dev-only screen at `/dev/kitchen-sink`. UI primitive showcase + smoke
buttons for the learning engine. Not visible in production builds.

## Conventions

- **IDs are lowercase snake_case**, prefixed by entity type (`c_`,
  `l_`, `q_`, `ch_`).
- **Plain text** in stem/explanation/intro/summary fields. Markdown
  rendering is post-Milestone-A polish.
- **Branch names are capitalised** (`Salt`, `Fat`) in the `title`
  field; lowercase in `branch_id`.
- **Code uses *item***; **UI says *question***. The dual is intentional
  and limited to this one term.
