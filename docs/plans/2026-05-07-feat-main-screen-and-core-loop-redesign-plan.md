---
title: Main screen and core loop redesign
type: feat
status: completed
date: 2026-05-07
origin: docs/brainstorms/2026-05-07-main-screen-and-core-loop-brainstorm.md
supersedes:
  - docs/plans/2026-05-06-feat-a6-leveled-mastery-review-tab-plan.md
---

# Main screen and core loop redesign

## Enhancement summary

**Deepened on:** 2026-05-08

Concrete patterns added at high-risk surfaces from current (2026) Supabase / Expo SDK 54 / Reanimated 4 / supabase-js best-practice research:

- **Schema**: questions reference sections via a single FK (`questions.section_id`), with a composite `(section_id, cognitive_level)` index for the hot practice-pool query — m2m deferred until a real multi-section authoring need shows up; new `curriculum_meta` row holding a content hash for cache invalidation; hardened RLS (`(select auth.uid())`, `WITH CHECK` on writes, `force row level security` + revoke on `review_log` for true append-only). DB-level JSON shape CHECK and `moddatetime` extension dropped (Supabase projects don't have them enabled by default; Zod handles JSON shape at seed time, hand-rolled `set_updated_at()` plpgsql replaces moddatetime).
- **Boot + cache**: Zustand boot action (not a hook), status-driven gate in root layout, compound cache key (`schema_version + content_hash`), cheap meta-only check before full re-pull. AsyncStorage pinned at 2.2.0 (3.x breaks SDK 54).
- **Optimistic writes**: Zustand outbox + NetInfo/AppState retry triggers (~30 lines, no React Query needed for one mutation type).
- **Reward animations**: mixed Reanimated 4 (bursts) + Lottie (milestones); exclude-last-2 variety pool; tap-to-skip via `cancelAnimation()` + 80ms fade. **`expo-av` swapped for `expo-audio`** (av is removed in SDK 55).
- **Seed script**: globs `content/**/*.yaml` and merges; idempotent upsert with `{ onConflict: "id" }`; exit codes (0/1/2); drift report (warn, never auto-delete). Use the `yaml` package; pair with Zod v4's `z.prettifyError()`.

## Overview

Replaces the current per-branch lesson list home screen + linear lesson player with a Duolingo-style **linear path of sections**. Drops concepts and lessons from the schema entirely; the curriculum is now a flat ordered list of **sections**, each declaring its own node sequence (Theory + N practice nodes at author-chosen levels). Content moves to **DB-backed** tables (no more JSON branch files). Bottom-tab Review surface is dropped in favor of **path-as-review-surface**: ◆ cross-branch nodes are engine-inserted between sections, and a lookup browser provides random-access to mastered theory.

This is the v1 shape. The previous A.6 leveled-mastery + Review-tab plan is **superseded**: cognitive levels survive (capped at L1–L4), `body_blocks` survive (move to sections), but the Review-tab surface and JSON-imported content layer are replaced.

## Problem statement

The current home shows a per-branch lesson list. Users have to choose where to go next; there is no progression scaffolding, no spaced reinforcement of past concepts beyond mastery decay, and the planned Review tab fails the "users-ignore-explicit-review-surfaces" pattern. The lesson player conflates theory + quiz into one phase machine. Content lives in JSON branch files, which makes editing slow and ties content updates to app releases. The concept/lesson distinction added complexity without buying clarity for users.

We want:
- **One primary action** (Continue) that resolves to "the right next thing" without user choice fatigue
- **One curriculum unit** — the section — combining theory + a content-defined practice sequence
- **A polymorphic node model** that handles theory, practice, cross-branch (and future mini-games) uniformly
- **Sequential mastery gates per section** — practice nodes follow the author's declared sequence; passing the last node unlocks the next section
- **DB-backed content** so authoring iterates without app rebuilds
- **Independent question pool** (single FK to sections — m2m deferred) so the engine can pull from past mastered sections for cross-section review rounds
- **Engine-inserted cross-branch reinforcement** every 2 sections, replacing the explicit Review tab
- **Random-access lookup** for already-learned theory, without re-introducing a Review tab

## Proposed solution

### Curriculum model

The curriculum is a flat ordered list of **sections**. Branches survive only as metadata (UI accent colors, optional grouping headers); they no longer gate progression.

Each section declares its own node sequence in content. The first node is always Theory; subsequent nodes are practice nodes at author-specified cognitive levels (L1–L4). Sections can be shallow (Theory + L1 + L2) or deep (Theory + L1 + L2 + L3 + L4), with whatever ordering the author wants — including reinforcement repeats (e.g., Theory + L1 + L1 + L2).

Example shapes:

```
[section.theory]                   — body_blocks, Liven-style progressive reveal
[section.practice @ L1]            — 3 MCQs, all-correct gate
[section.practice @ L2]
... (author decides where this section ends)
```

Passing the last practice node in a section unlocks the next section.

Cross-branch ◆ nodes are runtime-only synthetics inserted by the engine after every 2 completed sections. They draw 3 questions whose `section_id` is in the user's past mastered set.

```
Section 1 (Theory + author-chosen practice sequence)
Section 2 (Theory + author-chosen practice sequence)
[CROSS_BRANCH]                     ← engine-inserted
Section 3 (...)
Section 4 (...)
[CROSS_BRANCH]
Section 5 ...
```

### Node types

| Type | Source | Renderer | Pass condition |
|---|---|---|---|
| `theory` | Authored (per section) | Liven-style progressive `body_blocks` | Tap "Done reading" |
| `practice` | Authored (per section, ordered) | 3-question MCQ batch at the node's declared level | All 3 correct |
| `cross_branch` | Engine-inserted runtime | 3-question MCQ batch from past mastered sections (section_id ∈ mastered_set) | **Non-blocking** — advances regardless |

No `intro` node type. The very first section's theory blocks carry the welcome content.

No `node` table — section nodes live as a `nodes: jsonb` array on the section row. Synthetic node ids are derived as `n_<section_id>_<ordinal_in_section>` (theory always at ordinal 0).

### Core loop

1. User taps **Continue** on home.
2. Engine resolves "next node" from `user_path_state.current_node_id` → routes to `/session`.
3. Polymorphic renderer dispatches on node kind.
4. On node completion (or pass), reward screen plays → `path.advance()` writes new state → return home.
5. Path window on home reflects new position.

### Resolved decisions (from brainstorm + conversation rounds)

These are locked. Citations: see brainstorm: `docs/brainstorms/2026-05-07-main-screen-and-core-loop-brainstorm.md` for the visual + UX shape; the schema pivot below was settled in the planning conversation.

**Locked from the brainstorm:**
- **Linear, predefined curriculum** on home. No branch chooser. No bottom tabs. No Review tab.
- **Streak NOT in v1.** Daily goal counter: also no.
- **No numbers visible on home** (XP, %, counts, level numbers). Qualitative cues only.
- **Always-celebratory rewards.** Tiered: default 1.5s, milestone 2.5–3s. Variety pool of 5–8 default celebrations rotated.
- **Mascot present** in celebrations + empty/error states.
- **Calm palette + playful motion** (white/ivory + pastel accents).
- **MCQ-only in v1.** Polymorphic node renderer architecture from day one.

**Locked from the planning conversation:**
- **Section is the curriculum unit.** Concepts and lessons are deleted from the schema.
- **Cognitive ladder runs L1–L4.** L5 (Judgment) is dropped from v1 entirely. Schema cap = 4.
- **Sections declare their own node sequence.** First node is always theory; subsequent nodes are author-chosen practice nodes at L1–L4. A shallow section can be Theory + L1 + L2 (and stop there); a deep section can be Theory + L1 + L2 + L3 + L4. Repeats at the same level are allowed (e.g., Theory + L1 + L1 + L2 for warm-up reinforcement). `required_mastery_level` is dropped — section completion = passing the section's last practice node.
- **Sequential gates within a section.** Future practice nodes are not visible until the current one passes.
- **Practice node = batch of 3 questions, all must be correct to pass.** Fail → redo node, re-pull from level pool. Memorization-on-retry tolerated for v1 when level pool is thin.
- **Branches are metadata only** (UI accent colors, optional headers). Progression is purely linear by section ordinal.
- **Cross-branch ◆ insertion**: every 2 completed sections. Engine picks 3 questions whose `section_id` is in any past mastered section. Soft copy on early ones ("Quick recap").
- **Cross-branch pass condition**: non-blocking. Show right answers on miss, advance regardless.
- **Lookup browser**: button on home opens a full list of every section, past + current + future. Past + current are tappable for read-only theory replay; future sections render greyed and tapping them is a no-op (or surfaces a "not yet" hint). No replay-affects-mastery side effects.
- **Content lives in DB**. No JSON branch files. App fetches on launch. **Online-required for v1** (with AsyncStorage warm cache for fast subsequent launches).
- **Sections and questions on separate tables**. Questions have a single `section_id` FK; the engine pulls cross-section recap material at runtime by querying `section_id ∈ mastered_set`. m2m deferred — can be added non-breakingly if multi-section recap questions become a real authoring need.
- **Authoring flow**: seed script reads YAML/JSON source files → upserts into Supabase. Manual edits via Supabase Studio when needed.
- **Existing user data nuked on cutover.** `review_log` and `user_concept_state` rows are test data; dropped along with the old schema.

### Resolved gaps (from spec-flow analysis)

These were ambiguous in the brainstorm; locking them now to prevent later thrash.

- **First launch**: the very first section's theory node is the entry point. Path window past-slots are simply not rendered (window shrinks at edges). The first theory node's `body_blocks` carry the welcome content (no separate intro node type).
- **Mid-batch quit**: no mid-batch persistence. Closing the app on practice question 2/3 means the next session restarts the batch with a fresh re-pull. Reward fires on local node-pass, not server ack.
- **Fail screen**: no fail-celebration. Soft "Not quite — try again" prompt with the correct answers shown for missed questions, then a Retry CTA that re-pulls the batch.
- **Required mastery unreachable**: accept as a content-team responsibility. Seed-time validator floors at ≥1 question per (section, level). Aspirational target: ≥3 per (section, level).
- **Cross-branch with empty pool**: cross-branch is gated on ≥1 mastered section. The first ◆ fires after section 2, so by then the pool always has ≥2 sections worth of questions. Edge case removed by construction.
- **Curriculum complete**: final reward → terminal "You've finished v1" screen. Continue card replaced with a "Browse what you've learned" CTA into the lookup browser.
- **Auth model**: account-required (already implemented). Server is source of truth for path state. Last-write-wins on multi-device conflicts.
- **Network failure on advance**: optimistic local advance via Zustand store + queued retry. Reward fires on local commit. Sync drift reconciled on next app launch (server pulls take precedence).
- **Reward skip**: tap-to-skip allowed on default celebrations. First instance of each milestone tier is non-skippable; subsequent instances are skippable. Advance state commits at celebration *start*, not end.
- **Offline boot**: if no network and no cached content, show "Connect to internet" gate. If cached content exists from a previous launch, hydrate from cache and refresh in the background (stale-while-revalidate).

## Technical approach

### Architecture

#### Content schema (new)

Three tables. Branches are gone (just a free-text `branch` tag on sections for UI grouping if desired).

```sql
-- Sections: the curriculum unit.
create table public.sections (
  id text primary key,                 -- s_<descriptive_name>, e.g. s_salt_purposes
  ordinal integer not null unique,     -- linear curriculum order
  branch text,                         -- "salt" / "fat" / "acid" / "heat" — UI metadata only
  title text not null,
  body_blocks jsonb not null,          -- [{title: text, body: text}, ...]
  nodes jsonb not null,                -- ordered node sequence; see shape below
  sources text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- sections.nodes shape:
--   [
--     {"kind": "theory"},                       -- always at index 0
--     {"kind": "practice", "level": 1},
--     {"kind": "practice", "level": 2},
--     ...                                       -- author chooses length + levels
--   ]
-- Validator (Phase 1) enforces: index 0 is theory; remaining are practice
-- with level ∈ [1,4]; every (section_id, level) used has ≥1 question
-- with that section_id and cognitive_level.

-- Questions: independent pool. Each question belongs to one section
-- (single FK). m2m is deferred — can be added non-breakingly if real
-- multi-section recap questions become an authoring need.
create table public.questions (
  id text primary key,                 -- q_<descriptive_name>
  section_id text not null references public.sections(id) on delete cascade,
  type text not null check (type = 'mcq'),  -- discriminator for future types
  cognitive_level integer not null check (cognitive_level between 1 and 4),
  stem text not null,
  options jsonb not null,              -- [string, string, string, string]
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Composite tuned for the hot runtime query: 3 questions for
-- section_id=X at level=N.
create index questions_hot_idx on public.questions (section_id, cognitive_level);

-- JSON shape validation lives in scripts/seed/schema.ts (Zod) — the
-- pg_jsonschema CHECK constraint was dropped because the extension
-- isn't enabled by default on Supabase projects, and Zod runs before
-- any insert anyway.

-- Curriculum meta — single-row table holding the current content hash.
-- Seed script writes the hash; client checks meta before refetching content.
create table public.curriculum_meta (
  id smallint primary key check (id = 1),    -- enforce singleton
  content_hash text not null,
  updated_at timestamptz not null default now()
);
insert into public.curriculum_meta (id, content_hash) values (1, '') on conflict do nothing;

-- Public-read RLS for content tables (auth required, no per-user filter).
-- Wrap auth.uid() in (select ...) so the planner runs it once per statement.
alter table public.sections        enable row level security;
alter table public.questions       enable row level security;
alter table public.curriculum_meta enable row level security;

create policy "sections readable" on public.sections
  for select to authenticated using (true);
create policy "questions readable" on public.questions
  for select to authenticated using (true);
create policy "curriculum_meta readable" on public.curriculum_meta
  for select to authenticated using (true);
-- No insert/update/delete policies → only service_role writes (bypasses RLS).
```

#### User state schema (new)

Wipes the old `user_concept_state` + concept-bound `review_log` shape. Test data only — no migration required.

```sql
-- Per-user current path position. One row per user.
create table public.user_path_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_node_id text not null,                    -- synthetic: "n_<section_id>_theory" or "_l1"..."_l4" or "n_cb_after_<n>"
  sections_since_cross_branch integer not null
    default 0 check (sections_since_cross_branch between 0 and 1),
  updated_at timestamptz not null default now()
);

-- Per-user section mastery. Seeded by the path engine when a section's L4 passes.
create table public.user_section_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id text not null references public.sections(id) on delete cascade,
  mastered_at timestamptz,                          -- null until L4 passes
  needs_review boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, section_id)
);

-- Append-only attempt log. Idempotent per attempt + question.
create table public.review_log (
  attempt_id uuid not null,                         -- one per practice/cross_branch batch
  question_id text not null references public.questions(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id text references public.sections(id),  -- the section this attempt was contextualized within (null for cross_branch)
  cognitive_level integer not null check (cognitive_level between 1 and 4),
  correct boolean not null,
  response_ms integer,
  session_id text,
  submitted_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create index review_log_user_section_idx on public.review_log(user_id, section_id) where correct = true;

-- Indexes on user_id are mandatory for RLS-filtered tables (planner needs them).
create index user_section_state_user_idx on public.user_section_state(user_id);
create index review_log_user_idx on public.review_log(user_id);

-- RLS for own-rows-only tables. WITH CHECK on writes prevents user_id reassignment.
alter table public.user_path_state    enable row level security;
alter table public.user_section_state enable row level security;
alter table public.review_log         enable row level security;

-- Belt-and-suspenders for true append-only on review_log:
-- force RLS even for the table owner, and revoke update/delete grants entirely.
alter table public.review_log force row level security;
revoke update, delete on public.review_log from authenticated, anon;

create policy "path_state own: read"   on public.user_path_state for select
  to authenticated using ( (select auth.uid()) = user_id );
create policy "path_state own: insert" on public.user_path_state for insert
  to authenticated with check ( (select auth.uid()) = user_id );
create policy "path_state own: update" on public.user_path_state for update
  to authenticated
  using      ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "section_state own: read"   on public.user_section_state for select
  to authenticated using ( (select auth.uid()) = user_id );
create policy "section_state own: insert" on public.user_section_state for insert
  to authenticated with check ( (select auth.uid()) = user_id );
create policy "section_state own: update" on public.user_section_state for update
  to authenticated
  using      ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "review_log own: read"   on public.review_log for select
  to authenticated using ( (select auth.uid()) = user_id );
create policy "review_log own: insert" on public.review_log for insert
  to authenticated with check ( (select auth.uid()) = user_id );
-- intentionally no update/delete policies; revoked above too.

-- updated_at trigger (use moddatetime extension for brevity).
create extension if not exists moddatetime;
create trigger sections_updated_at before update on public.sections
  for each row execute procedure moddatetime(updated_at);
create trigger questions_updated_at before update on public.questions
  for each row execute procedure moddatetime(updated_at);
create trigger user_path_state_updated_at before update on public.user_path_state
  for each row execute procedure moddatetime(updated_at);
create trigger user_section_state_updated_at before update on public.user_section_state
  for each row execute procedure moddatetime(updated_at);
create trigger curriculum_meta_updated_at before update on public.curriculum_meta
  for each row execute procedure moddatetime(updated_at);
```

ERD:

```mermaid
erDiagram
  profiles ||--o| user_path_state : has
  profiles ||--o{ user_section_state : has
  profiles ||--o{ review_log : writes
  sections ||--o{ user_section_state : tracked_by
  sections ||--o{ questions : owns
  questions ||--o{ review_log : answered_in

  sections {
    text id PK
    int ordinal UK
    text branch
    text title
    jsonb body_blocks
    jsonb nodes
  }

  questions {
    text id PK
    text section_id FK
    text type
    int cognitive_level
    text stem
    jsonb options
    int correct_index
    text explanation
  }

  user_path_state {
    uuid user_id PK
    text current_node_id
    int sections_since_cross_branch
  }

  user_section_state {
    uuid user_id PK_FK
    text section_id PK_FK
    timestamptz mastered_at
    bool needs_review
  }

  review_log {
    uuid attempt_id PK
    text question_id PK_FK
    uuid user_id FK
    text section_id FK
    int cognitive_level
    bool correct
  }
```

#### Authoring + seed flow

```
content/
  *.yaml                 ← any number of files; each can hold sections:, questions:, or both

scripts/seed/
  index.ts               ← entry: globs content/**/*.yaml, validates, upserts
  schema.ts validate.ts  ← Zod + cross-ref + coverage checks
  upsert.ts hash.ts drift.ts env.ts
```

Seed script behavior:
- Glob `content/**/*.yaml` and merge `sections:` / `questions:` arrays from every file
- Validate: every (section_id, level) referenced in `section.nodes` has ≥1 question with that `section_id` and `cognitive_level`
- Upsert: idempotent by `id` (insert or update, never duplicate)
- Soft-deletion: questions/sections present in DB but absent from YAML are flagged in the drift report — not auto-deleted (manual cleanup via Studio)

Validation (server-side, before seed):
- Section ids match `^s_[a-z0-9_]+$`
- Question ids match `^q_[a-z0-9_]+$`
- Sections have unique `ordinal`
- Each section has `body_blocks: [{title, body}, ...]` non-empty
- Each section has `nodes: [...]` with `nodes[0].kind === "theory"` and every subsequent entry `{kind: "practice", level: 1..4}`
- For every (section_id, level) referenced in `section.nodes`, ≥1 question exists with that `section_id` and `cognitive_level` (**hard floor**; aspirational is ≥3 so re-attempts vary)
- Every question's `section_id` references an existing section
- Every question has 4 options and `correct_index ∈ [0,3]`
- Every question has `cognitive_level ∈ [1,4]`

#### Content fetch + cache (mobile)

```
apps/mobile/src/shared/content/
  fetch.ts                ← supabase.from('sections').select(...) etc.
  cache.ts                ← AsyncStorage hydration + write-through
  store.ts                ← Zustand store: sections, questions, m2m index
  hooks.ts                ← useSection(id), useQuestionsForLevel(sectionId, level), etc.
```

Boot sequence:
1. Hydrate store from AsyncStorage cache (sync, instant).
2. If cache present: render immediately.
3. Async background fetch from Supabase. On success, replace store + write through to cache.
4. If no cache and fetch fails: show "Connect to internet" gate.

For v1 we accept "stale until next launch" — content updates require an app restart to reflect.

#### Path engine

`apps/mobile/src/features/learning/path.ts` exposes:

```typescript
// Synthetic node ids:
//   n_<section_id>_<index_in_section>          // theory at index 0, practice at 1..N-1
//   n_cb_<index>                               // cross_branch synthetic

type RuntimeNode =
  | { id: string; kind: "theory"; section: Section }
  | { id: string; kind: "practice"; section: Section; level: 1|2|3|4; questions: Question[] }
  | { id: string; kind: "cross_branch"; cb_index: number; questions: Question[] };

// Build the global runtime sequence: walk sections in ordinal order,
// emit each section's authored nodes (section.nodes[]) verbatim,
// splice in cross_branch after every 2 completed sections.
function buildRuntimeSequence(): RuntimeNode[];

function nextNode(position: PathPosition): RuntimeNode | null;

// Idempotent advance — composite-PK upsert into user_path_state.
async function advance(userId: string, completedNodeId: string): Promise<PathPosition>;
```

Practice question pool selection: `questions` filtered by `question_sections.section_id === current.section_id` AND `cognitive_level === current.level`, shuffled, first 3.

Cross-branch question pool: `questions` filtered by `question_sections.section_id IN (mastered_sections)`, shuffled, first 3. (Level distribution: free — engine doesn't pin a target level for cross_branch in v1.)

#### Polymorphic renderer

Replaces `apps/mobile/app/lesson/[id].tsx` with `apps/mobile/app/session/index.tsx`:

```typescript
export default function Session() {
  const { position } = usePathState();
  const node = useMemo(() => nextNode(position), [position]);
  if (!node) return <CurriculumCompleteScreen />;
  switch (node.kind) {
    case "theory":       return <TheoryNode node={node} />;
    case "practice":     return <PracticeNode node={node} />;
    case "cross_branch": return <CrossBranchNode node={node} />;
  }
}
```

### Implementation phases

Order respects dependencies. **Phases 0–1 must land before content authoring starts.**

#### Phase 0: Schema rewrite (DB)

- [x] New migration `20260508120000_redesign_schema.sql`: drops old `user_concept_state` + `lesson_completion` + `review_log`; creates `sections`, `questions`, `question_sections` (with denormalized `cognitive_level`), `curriculum_meta`, `user_path_state`, `user_section_state`, new `review_log`. Includes pg_jsonschema CHECK on `sections.nodes`, hardened RLS, `force RLS` + revoke on `review_log`, moddatetime triggers.
- [x] Drop `apps/mobile/src/shared/content/branches/*.json`, `content/index.ts`, `content/schema.ts`, `content/hash.ts` (whole content/ dir).
- [x] Delete `scripts/validate-content.ts` (Phase 1 reintroduces a server-side variant).
- [x] Delete `features/learning/{mastery.ts, useMasteryState.ts, completion.ts, submit.ts}` and `features/lesson/MCQ.tsx`. `shuffle.ts` and `uuid.ts` survive as utilities.
- [x] Stub `apps/mobile/app/index.tsx` (Phase 0 placeholder) and `apps/mobile/app/lesson/[id].tsx` (redirect to home).
- [x] Trim `apps/mobile/app/dev/kitchen-sink.tsx` to UI primitives only (drop content + submit smoke).

**Success criteria**: migration written (apply manually via `supabase db push`); `pnpm --filter mobile typecheck` clean; `pnpm --filter mobile lint` clean.

#### Phase 1: Authoring format + seed script + first batch of content

- [x] `content/sections.yaml` and `content/questions.yaml` formats specified — one example fixture committed (`s_salt_purposes` with theory + L1 + L2 + 3 questions).
- [x] `scripts/seed/{index, env, schema, validate, hash, upsert, drift}.ts`: reads YAML, validates (Zod + cross-refs + coverage), computes content hash, upserts via service-role, reports drift.
- [x] `pnpm seed` and `pnpm validate` package scripts. Validate-only path lazy-imports the writer modules so it runs without a service-role key in scope (CI-friendly).
- [x] Authoring rules updated in `content/content_generation_rules.md`: section-as-unit, author-declared `section.nodes`, single-FK question targeting, L1–L4 ladder, coverage floor.
- [x] Service-role key loaded from `.env.local` via `dotenv/config`. `.gitignore` already covers `.env*.local`.
- [ ] Seed initial content: ~5 sections + their questions. **Open** — content authoring is yours; the example fixture is enough to verify the pipeline.

Example YAML:

```yaml
# content/sections.yaml
sections:
  - id: s_salt_purposes
    ordinal: 1
    branch: salt
    title: What salt actually does
    body_blocks:
      - title: Beyond saltiness
        body: |
          Salt does not only add a salty taste. In small amounts, it makes
          food taste clearer, less bitter, and more complete.
      - title: What "flat" means
        body: |
          When food tastes flat, the issue is usually under-salting...
    nodes:
      - { kind: theory }
      - { kind: practice, level: 1 }
      - { kind: practice, level: 2 }
      - { kind: practice, level: 3 }
    sources:
      - "Harold McGee, On Food and Cooking"

# content/questions.yaml
questions:
  - id: q_salt_purposes_seasoning_meaning
    section_id: s_salt_purposes
    cognitive_level: 1
    stem: What does seasoning usually mean in cooking?
    options:
      - Making food taste salty enough to notice
      - Adjusting food so it tastes balanced and clear
      - Adding spices until the flavor tastes strong
      - Changing texture before changing flavor
    correct_index: 1
    explanation: |
      Seasoning means adjusting flavor so food tastes balanced and clear.
      Salt is the main tool, but the goal is balance, not saltiness.
```

Each YAML file under `content/` can hold any combination of `sections:` and `questions:` keys at the top level — the seed script globs every `*.yaml` and merges. Per-topic batches (one file with the section + its questions) are the recommended layout.

Seed skeleton:

```ts
// scripts/seed/index.ts
const merged = await loadAndMergeContent();              // globs content/**/*.yaml
const { issues, content } = validateAll(merged);
if (issues.some(i => i.level === "error")) process.exit(1);

await upsertSections(content.sections);
await upsertQuestions(content.questions);                // section_id is part of each row
await writeContentHash(hashOf(content));                 // updates curriculum_meta
await reportDrift({ sections: ids(content.sections), questions: ids(content.questions) });
```

Exit codes: `0` clean, `1` validation errors, `2` env/IO errors. All diagnostics on stderr. Errors use Zod v4's `z.prettifyError()` for formatted output.

Drift detection compares YAML ids to DB ids and warns (never auto-deletes — drift usually means a renamed id with FK references in user state).

Transactions: supabase-js has no client-side transaction primitive. v1 strategy: order operations by FK dependency (sections → questions → meta) and accept partial success. Reruns are idempotent. Move to a Postgres function (`rpc("seed_content", ...)`) only if FK-ordering pain emerges.

**Success criteria**: `pnpm validate` passes. `pnpm seed` writes to the dev Supabase instance. Querying `select * from sections order by ordinal` returns the seeded rows.

#### Phase 2: Content fetch + cache (mobile)

- [x] `apps/mobile/src/shared/content/types.ts`: TS types for `Section`, `Question`, `SectionNode`, `QuestionIndex`.
- [x] `apps/mobile/src/shared/content/fetch.ts`: typed Supabase queries (`fetchContentMeta`, `fetchSections`, `fetchQuestions`) + `indexQuestions(...)` helper.
- [x] `apps/mobile/src/shared/content/cache.ts`: AsyncStorage helpers (`readCache`, `writeCache`, `clearCache`) keyed by `cache:curriculum:v1`.
- [x] `apps/mobile/src/shared/content/store.ts`: Zustand store + `boot()` (idempotent, fires once) + `refresh()` (used by retry). Cheap-meta-check before full pull.
- [x] `apps/mobile/src/shared/content/hooks.ts`: selector hooks (`useContentStatus`, `useAllSections`, `useSection`, `useQuestionsForLevel`, `useQuestionsForSections`).
- [x] `apps/mobile/src/features/content/OfflineGate.tsx`: minimal "Connect to internet" screen with retry.
- [x] Boot wiring in `apps/mobile/app/_layout.tsx`: `<ContentGate>` watches session, fires boot once authenticated, renders status-driven (`null` while hydrating, `<OfflineGate/>` when gated, `<Stack/>` when ready).
- [x] Pinned `@react-native-async-storage/async-storage` at `2.2.0` (3.x is incompatible with SDK 54).
- [x] Added `zustand@5` to mobile deps.
- [x] Phase 2 smoke-test home renders section count + first section title + first L1 question stem.

```ts
// apps/mobile/src/shared/content/store.ts (skeleton)
const SCHEMA_VERSION = 1;
const CACHE_KEY = `cache:curriculum:v${SCHEMA_VERSION}`;
const META_KEY  = `cache:curriculum:meta:v${SCHEMA_VERSION}`;

type Status = 'idle' | 'hydrating' | 'ready' | 'gated';

export const useCurriculum = create<CurriculumState>((set, get) => ({
  status: 'idle',
  sections: [], questions: [], qByLevel: new Map(),
  contentHash: null,

  boot: async () => {
    set({ status: 'hydrating' });
    const [cached, meta] = await Promise.all([
      AsyncStorage.getItem(CACHE_KEY),
      AsyncStorage.getItem(META_KEY),
    ]);
    if (cached && meta) {
      const data = JSON.parse(cached);
      const { contentHash } = JSON.parse(meta);
      set({ ...data, contentHash, status: 'ready' });  // render immediately
    }
    // Background refresh — do NOT await.
    get().refresh().catch(() => {
      if (!cached) set({ status: 'gated' });
    });
  },

  refresh: async () => {
    // Cheap meta-only check first.
    const { data: meta, error } = await supabase
      .from('curriculum_meta').select('content_hash').single();
    if (error) throw error;
    if (meta.content_hash === get().contentHash) return;  // no-op

    const [{ data: sections }, { data: questions }, { data: qs }] = await Promise.all([
      supabase.from('sections').select('*').order('ordinal'),
      supabase.from('questions').select('*'),
      supabase.from('question_sections').select('*'),
    ]);
    const qByLevel = indexQuestionsByLevel(qs!);  // Map<section_id, Map<level, question_id[]>>
    await Promise.all([
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ sections, questions, qByLevel })),
      AsyncStorage.setItem(META_KEY,  JSON.stringify({ contentHash: meta.content_hash })),
    ]);
    set({ sections, questions, qByLevel, contentHash: meta.content_hash, status: 'ready' });
  },
}));
```

**Success criteria**: cold launch with network → fetches + populates store. Warm launch with cache → renders instantly, refreshes in background. Cold launch offline → shows gate.

#### Phase 3: Path engine + state

- [x] `apps/mobile/src/features/learning/path.ts`: pure engine — `sectionNodeId`/`crossBranchNodeId` encoders, `parseNodeId` decoder, `getCurrentRuntimeNode`, `advanceFrom` (returns `{nextNodeId, newSectionsSinceCb, masteredSectionId}`), `initialNodeId`. Runtime descriptors don't carry questions; renderer (Phase 4) resolves via content hooks.
- [x] `apps/mobile/src/features/learning/pathStore.ts`: Zustand store + outbox. State: `status`, `currentNodeId`, `sectionsSinceCrossBranch`, `masteredSectionIds: Set`, `outbox`. Actions: `bootstrap(userId)`, `advance()`, `flushOutbox()`. Optimistic local update + queued upserts (latest path-write wins; mastery dedupes by section_id). NetInfo + AppState retry triggers wired at module load.
- [x] `apps/mobile/src/features/learning/usePath.ts`: selector hooks (`usePathStatus`, `useCurrentNodeId`, `useCurrentRuntimeNode`, `useMasteredSections`, `useIsSectionMastered`).
- [x] Mastery rule lives inside `advanceFrom`. Passing the section's last practice node returns a `masteredSectionId`; the store queues the `user_section_state.mastered_at` write.
- [x] Bootstrap: on first sign-in with no `user_path_state` row, write `current_node_id = sectionNodeId(first_section.id, 0)`. Returning users hydrate from server.
- [x] `<PathGate>` in `apps/mobile/app/_layout.tsx` runs after ContentGate, gates render until path state hydrates.
- [x] Phase 3 debug home: shows current node descriptor + mastered count + a "Pretend I passed this" button so the engine is exercisable without a renderer.

Added dep: `@react-native-community/netinfo@11.4.1`.

**Success criteria**: completing a section's last practice node writes `user_section_state.mastered_at`. Cross-branch fires after every 2 mastered sections. Advance is idempotent under retry.

#### Phase 4: Polymorphic node renderer (replaces lesson player)

- [x] New route: `apps/mobile/app/session/index.tsx` (no `[id]` param — path state drives content).
- [x] Components:
  - [x] `apps/mobile/src/features/session/MCQ.tsx` — single question display (selected/submitted state, green/red tint, explanation card).
  - [x] `apps/mobile/src/features/session/TheoryNode.tsx` — Liven-style progressive `body_blocks` reveal.
  - [x] `apps/mobile/src/features/session/PracticeNode.tsx` — 3-question batch, all-correct gate, retry with fresh shuffle from same pool.
  - [x] `apps/mobile/src/features/session/CrossBranchNode.tsx` — 3-question batch from past mastered sections, non-blocking, advances regardless of correctness.
- [x] Old `apps/mobile/app/lesson/[id].tsx` route → kept as a redirect to `/` from Phase 0 (Phase 8 deletes it entirely).
- [x] New attempt logging: `submitAttempt({ attemptId, question, sectionId, correct, ... })` writes one row per question to `review_log`. Idempotent via composite PK; 23505 conflicts treated as success (replay-safe).
- [x] Home updated: real "Continue" button routes to `/session`; debug "Pretend I passed" replaced.

**Success criteria**: completing a node advances path state. Failing a practice node re-shows it with re-pulled questions. Cross-branch advances on submit regardless of correctness.

#### Phase 5: Home screen + path window

- [x] `apps/mobile/src/features/learning/pathWindow.ts`: pure helper — `buildSectionViews(currentNodeId, sections, masteredSet)` returns each section + its nodes with per-node status (past/current/future); `pickWindowSlice(views)` picks the slice to render (prev mastered + current + next locked).
- [x] `apps/mobile/src/features/home/PathWindow.tsx`: vertical render of the slice. Section dividers (── Title ── ✓/(locked)/current). Nodes shown with kind glyph (★ theory, ●/○ practice). Current node has "← Next"; past nodes have ✓; future nodes muted.
- [x] `apps/mobile/src/features/home/ContinueCard.tsx`: large primary CTA. Subtitle = section title (no "Practice/Theory/Recap" framing word per brainstorm). Cross-branch shows "Quick recap". Curriculum-complete swaps to a quiet "Done for now".
- [x] `apps/mobile/src/features/home/LookupButton.tsx`: top-right placeholder. Phase 6 wires to /library; for now shows a "coming soon" alert so the layout slot is established.
- [x] `apps/mobile/app/index.tsx`: assembles LookupButton (top-right) + PathWindow + ContinueCard + sign-out footer. No counters, no numbers.

**Success criteria**: home renders correctly for: fresh user (first theory node, empty past), mid-curriculum user, curriculum-complete user. Continue navigates correctly.

#### Phase 6: Lookup browser

- [x] New route: `apps/mobile/app/library/index.tsx` — list of every section in ordinal order.
- [x] `apps/mobile/src/features/library/SectionListItem.tsx` — single row with status glyph (✓ mastered / ● current / 🔒 future).
- [x] Status derived from `buildSectionViews` (reused from Phase 5's pathWindow helper). Mastered + current are tappable; future are greyed and disabled with an accessibility hint.
- [x] Read-only theory route: `apps/mobile/app/library/[sectionId].tsx` — reuses `TheoryNode` with `onDone={router.back}` so there's no path advance, no DB write. Locked sections redirect back to /library defensively.
- [x] LookupButton on home now routes to `/library` (was a placeholder Alert).
- [x] Routes registered in `app/_layout.tsx`.

**Success criteria**: every section visible in ordinal order, with the right tap-state. Future sections are greyed and a no-op tap. Re-reading does not trigger any DB writes or path advances.

#### Phase 7: Reward screen system — DEFERRED to v1.1

**Status: out of scope for v1.** The full celebration spec (Reanimated
bursts + Lottie milestones + variety pool + sound + haptics + mascot
reactions) requires audio assets, Lottie sequences, and a mascot
animation pass that don't exist yet. v1 ships without celebrations;
node passes flow straight back to home with no reward beat.

The original Phase 7 spec remains as a reference for the v1.1
polish pass — see Future considerations.

**Original spec (preserved for v1.1):**

- `apps/mobile/src/features/reward/Reward.tsx`: switches between default and milestone variants.
- Mixed approach: 5–8 default celebration variants in Reanimated 4 (worklet-based scale/rotate/opacity bursts, ~1.5s); milestones in Lottie (richer pre-designed sequences, ~2.5–3s).
- Variety pool: exclude-last-2 (simpler than weighted random, sufficient for 5–8 items).
- Milestone triggers: first ever node passed; first section completed; first cross-branch passed; every 5 sections; curriculum complete.
- Sound via `expo-audio`. Haptics via `expo-haptics`. Both fire-and-forget.
- Reduce-motion check via `AccessibilityInfo` — short-circuit to a 200ms fade when enabled.
- Toggle flags exposed via local config (settings UI deferred to v1.1).

```tsx
// apps/mobile/src/features/reward/BurstCelebration.tsx (default variant skeleton)
export function BurstCelebration({ onDone, haptics, sound }: Props) {
  const scale = useSharedValue(0), rotate = useSharedValue(-15), opacity = useSharedValue(0);

  useEffect(() => {
    if (haptics) triggerHaptic();                    // JS thread, fire-and-forget
    if (sound)   playSound('burst');
    opacity.value = withTiming(1, { duration: 120 });
    rotate.value  = withSpring(0, { damping: 6, stiffness: 180 });
    scale.value   = withSequence(
      withSpring(1.15, { damping: 5, stiffness: 220 }),
      withTiming(1, { duration: 120 }),
      withDelay(900, withTiming(0, { duration: 220 }, (finished) => {
        'worklet';
        if (finished) runOnJS(onDone)();             // worklet → JS handoff
      })),
    );
  }, []);

  const skip = () => {
    cancelAnimation(scale); cancelAnimation(rotate); cancelAnimation(opacity);
    opacity.value = withTiming(0, { duration: 80 }, (f) => {
      'worklet'; if (f) runOnJS(onDone)();
    });
  };

  return <Pressable onPress={skip} ...><Animated.View style={[styles.badge, animatedStyle]} /></Pressable>;
}

// Variety pool — exclude-last-2.
let recent: number[] = [];
export function pickVariant<T>(pool: T[]): T {
  const candidates = pool.map((_, i) => i).filter(i => !recent.includes(i));
  const idx = candidates[Math.floor(Math.random() * candidates.length)];
  recent = [idx, ...recent].slice(0, 2);
  return pool[idx];
}

// expo-audio: preload players once at app start, fire-and-forget on celebration start.
const players = {
  burst:     createAudioPlayer(require('@/assets/sfx/burst.mp3')),
  milestone: createAudioPlayer(require('@/assets/sfx/milestone.mp3')),
};
export function playSound(key: keyof typeof players) {
  const p = players[key]; p.seekTo(0); p.play();     // no await
}
```

**Success criteria**: every node-pass plays a celebration. Milestones fire correctly. Tap-to-skip works on defaults; first-of-tier milestones non-skippable.

#### Phase 8: Cleanup + supersede

- [x] Delete `apps/mobile/app/lesson/[id].tsx` (Phase 0 redirect stub) and remove its Stack.Screen entry.
- [x] MCQ.tsx — already lives at `apps/mobile/src/features/session/MCQ.tsx` (Phase 4 created it fresh; the old `features/lesson/` location was deleted in Phase 0).
- [x] Remove `@react-navigation/bottom-tabs` from `apps/mobile/package.json`. Verified no runtime imports reference it.
- [x] Mark A.6 plan as superseded in its frontmatter (`status: superseded`, `superseded_by: ...`) with a banner at the top.
- [x] Add a banner to `docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md` pointing the home-screen / core-loop story at this redesign plan.
- [x] `apps/mobile/src/shared/content/branches/` — already gone (Phase 0).

**Success criteria**: `pnpm typecheck` clean; `pnpm validate` clean; `pnpm --filter mobile lint` clean; app boots through end-to-end golden path.

## Alternative approaches considered

- **Keep concepts + lessons + JSON content.** Rejected by the user during planning: the abstraction wasn't paying its keep, and JSON-bundled content tied edits to app releases.
- **Uniform Theory + L1–L4 per section (engine-derived).** Considered and initially planned, then revised in favor of author-declared `section.nodes`. Forcing every section to ship an L4 question creates contrived "Diagnosis" content for shallow sections (e.g., types of salt). Author-declared sequences let shallow sections be Theory + L1 + L2 and deep ones be Theory + L1 + L2 + L3 + L4, with optional same-level repeats for reinforcement. Cost: more authoring decisions per section. Benefit: right-sized content depth, no contrived L4s.
- **Keep L5 (Judgment/Tradeoff) in the schema.** Dropped for v1. Schema cap = 4. Easy to raise later.
- **Engine-generated section structure inferred from question pool.** Considered. Rejected: an explicit `section.nodes` array gives an unambiguous authoring surface; structure is a content decision, not engine logic.
- **Online-only with no cache.** Considered. Rejected: cold-start latency would feel awful. Stale-while-revalidate is ~30 lines of code.
- **Migrate existing user data instead of nuking.** Rejected by the user: it's test data, and the schema delta is large enough that backfilling would introduce more risk than reward.

## System-wide impact

### Interaction graph

```
home (Continue tap)
  → /session navigate
    → usePathState() reads user_path_state
    → nextNode(position) walks runtime sequence (built from cached content)
    → renderer dispatches on node.kind
      → user interaction (e.g. answer 3 MCQs)
        → submitAttempt() per question → review_log insert
        → on pass: pathStore.advance(node.id)
          → optimistic local update
          → queued server upsert to user_path_state
          → if this was the section's last practice node: write user_section_state.mastered_at
          → if section just completed: sections_since_cross_branch++
          → if sections_since_cross_branch reaches 2: next nextNode() returns synthetic cross_branch
        → reward screen plays
        → on dismiss: navigate back to home
          → home reads new path state, re-renders path window
```

### Error & failure propagation

- **submitAttempt failure**: silent (existing fire-and-forget; idempotent via composite PK). Recovery on retry.
- **path advance failure**: queued retry. Optimistic local position holds. On boot, server pull reconciles drift (server wins on conflict — last-write-wins by `updated_at`).
- **Content fetch failure on boot, no cache**: "Connect to internet" gate. App refuses to render `/session`.
- **Practice level pool empty (≤0 questions)**: Phase 1 validator catches at seed time. Runtime fallback: log + advance silently (degraded — content bug, not user-facing failure).

### State lifecycle risks

- **Mid-batch quit**: by design, no persistence. Reopen restarts the batch.
- **Optimistic local advance + server failure**: local position drifts ahead of server. Reconciliation on boot: if server `updated_at` > local stamp, server wins; else push local. Idempotent.
- **Multi-device**: last write to `user_path_state` wins. Practical conflict window is small.
- **Content edited mid-session**: questions in the active batch are held by reference; updates to those questions in DB don't affect the in-progress batch. Next launch's fetch picks up changes.
- **Deleted content while user is mid-position**: `user_path_state.current_node_id` could reference a deleted section. Boot-time reconciliation: if `current_node_id` resolves to nothing, snap user to nearest valid position (next unmastered section) and log.

### API surface parity

- **MCQ component** stays — embedded by both Practice and CrossBranch nodes.
- **submitAttempt** signature changes: `(question_id, section_id, cognitive_level, ...)` (no more `concept_id`).
- **`useMasteryState`** rebuilt as `useSectionMasteryState`.
- **`useCompletedLessons`** deleted — no concept of "completed lesson" anymore.

### Integration test scenarios

1. **Fresh user golden path**: sign in → home shows first theory node → tap Continue → /session renders TheoryNode → tap "Done reading" → reward → back to home → path window now shows current = practice L1.
2. **Practice fail + retry**: at practice L2 with a 3-item L2 pool, deliberately answer 1 wrong → fail screen shows correct answers → tap Retry → batch re-pulls (potentially same items, accepted) → answer all 3 correct → advance.
3. **Section completion + cross-branch insertion**: complete sections 1 and 2 → next node is a synthetic cross_branch with 3 questions whose `section_id` is in {section 1, section 2} → answer some wrong → cross_branch advances regardless → next node is theory of section 3.
4. **Curriculum complete**: complete final practice node of last section → terminal screen with browse-only CTA → tap → lookup browser opens.
5. **Multi-device**: complete node A on device 1 (server upsert succeeds). Open device 2 → home reflects post-A position. Complete node B on device 2 → device 1 next launch reflects post-B position.
6. **Offline complete + sync**: airplane mode → complete node → reward fires → local position advances → re-enable network → on next render, server upsert flushes from queue.
7. **Cold offline boot, no cache**: clear AsyncStorage, airplane mode, launch app → "Connect to internet" gate.
8. **Warm offline boot, with cache**: AsyncStorage has prior content, airplane mode, launch app → renders home from cache → background refresh fails silently → user can complete sessions normally; advance writes queue.

## Acceptance criteria

### Functional

- [ ] Home screen renders path window (past 2 / current / future 2) and Continue card. No bottom tabs. No streak chip.
- [ ] Tapping Continue navigates to `/session` and renders the correct node kind.
- [ ] Theory node: Liven-style progressive `body_blocks`. Tap-to-advance once all blocks revealed.
- [ ] Practice node: shows 3 MCQs at the node's level. All correct → pass. Any wrong → fail screen → Retry re-pulls batch.
- [ ] Cross-branch node: shows 3 MCQs from past mastered sections. Submit advances regardless of correctness. Wrong answers show correct value on the fail screen.
- [ ] Section completion (last practice node passed) writes `user_section_state.mastered_at`. After every 2 mastered sections, the next resolved node is a synthetic cross_branch.
- [x] Lookup browser shows every section in ordinal order. Past + current are tappable; future sections render greyed and don't open. Re-reading theory writes nothing.
- [ ] Curriculum-complete terminal screen with a browse CTA.
<!-- Reward screen acceptance criterion deferred to v1.1 along with the rest of Phase 7. -->

### Non-functional

- [ ] Warm cold-start (with AsyncStorage cache) renders home in <300ms.
- [ ] Cold cold-start (no cache, with network) blocks until content fetch resolves; shows splash/loader during fetch.
- [ ] Practice node batch evaluation is local (no network round-trip); server writes happen async.
- [ ] No `@react-navigation/bottom-tabs` import in the bundle.
- [ ] All routes pass the auth gate (`/session` and `/library` require sign-in).

### Quality gates

- [ ] `pnpm validate` passes against authored YAML content.
- [ ] `pnpm seed` writes content cleanly to dev Supabase.
- [ ] `pnpm --filter mobile typecheck` clean.
- [ ] `pnpm --filter mobile lint` clean.
- [ ] Manual end-to-end run on iOS simulator: theory → practice (with one fail-retry) → section complete → cross-branch → terminal.

## Dependencies & prerequisites

- Supabase project linked + service-role key in `.env.local` for seed runs (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`). `.env*.local` already gitignored.
- A.6 Phase 1 cognitive_level concepts (already shipped) — most gets dropped on cutover, but the cognitive ladder design carries forward (capped at L1–L4 now).
- Reanimated 4 already in the bundle (used by TheoryNode block-reveal; v1.1 reward system will build on it further).
- `supabase` CLI installed and authenticated.
- Postgres extensions enabled in Supabase dashboard: `pg_jsonschema` (CHECK constraint on `sections.nodes`), `moddatetime` (auto `updated_at`).
- **Pin `@react-native-async-storage/async-storage` to `2.2.0`** (3.x is incompatible with SDK 54; tracked as Expo issue #43757).
- Switch from `expo-av` to **`expo-audio`** (`expo-av` is removed in SDK 55; SDK 54 already supports `expo-audio`).
- Add `@react-native-community/netinfo` for outbox retry triggers (fires `flushOutbox` on connectivity regain).
- Add `yaml` package (not `js-yaml`) for seed parsing — better TS types and block-scalar support.

## Risk analysis & mitigation

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Content authoring blocked on schema lock | Medium | High | Land Phase 0 + 1 first. The YAML format is the contract for content authors. |
| Existing dev users land on broken state after cutover | Low | Medium | Drop + recreate is a clean cut. Test users re-sign-in get a fresh `user_path_state` row. |
| Cross-branch pool has gaps | Medium | Low | Validator floor: every section needs ≥1 question at every level used in `section.nodes`. Cross-branch pool is the union of mastered sections' questions (by `section_id`); non-blocking on miss. |
| Stale-while-revalidate cache shows old content | Low | Low | Acceptable for v1. Optional v1.1: bump a `content_version` key on every seed and force-refresh when local version differs. |
| Polymorphic renderer over-engineered for v1's MCQ-only reality | Low | Low | Discriminated-union dispatch is ~20 lines. Cost is trivial; payoff arrives at the first non-MCQ node type. |
| Online-required gate frustrates users with intermittent connectivity | Medium | Medium | Once cache is populated (after the first online launch), warm starts work offline. Only the very first launch demands network. |
| Authors over- or under-size sections (too few practice nodes for hard concepts; too many for trivial ones) | Medium | Low | Author-controlled `section.nodes` is the right knob. Validator only enforces "≥1 question per (section, level) used"; depth judgment is the author's. Iterate from feedback during content review. |

## Open questions

These survive into implementation; flagging now so they don't ambush a phase.

- **Lookup button location**. UI detail; resolve in Phase 5 design pass.
- **Path window size** (past 2 vs. past 3, future 2 vs. future 3). Resolve via prototype in Phase 5.
- **Mastery viz on path**: pip glyph (●●○○) vs. fill metaphor (salt cellar) vs. icon saturation. Default leaning: pip glyph. Resolve in Phase 5.
- **Section header treatment** (divider, ingredient icon, both). Phase 5.
- **Branch accent colors** (Salt / Fat / Acid / Heat). Phase 5 — load-bearing for visual identity.
- **Sound design + haptic patterns**. Deferred to v1.1 (Phase 7 spec).
- **Mascot states** (which moments, what does it do). Deferred to v1.1 (Phase 7 spec).
- **Profile / settings entry point**. Deferred to v1.1.
- **Content edit invalidation**: do we bump a `content_version` on every seed and force-refresh, or accept "stale until next launch"? Phase 2 default = stale-until-next-launch.

## Future considerations

- **Reward / celebration system** (deferred from this plan's Phase 7): default celebration burst, milestone tier, Lottie sequences, mascot reactions, sound + haptics, settings UI. Spec lives at `#### Phase 7` above; pull from there when ready.
- **v1.1 UI redesign** (inverted scroll, tap-the-current-node, circular pictogram cards): see `docs/brainstorms/2026-05-10-v1.1-ui-redesign-brainstorm.md`.
- **v2 mini-games**: drag-to-match, ordering, image-id. Drop in as new node kinds — schema and renderer are ready.
- **Interest forks**: vegetarian / Italian / etc. Side branches via `branch` metadata + filter.
- **Streak / daily goal** (revisit post-launch if engagement signals warrant).
- **Map view as a separate screen**: superseded — Phase 6 lookup browser shows the full curriculum (greyed for future), so a dedicated map screen isn't needed in v1. May return in v1.1 with richer visuals (section thumbnails, branch grouping, mastery glyphs).
- **Onboarding value-quiz**: separate from this redesign; revisit after v1 ships.
- **Question authoring beyond YAML**: an admin UI that lets the author iterate without git churn.
- **Content versioning**: per-question/per-section hashes for granular invalidation (currently global cache replace).

## Documentation plan

- Update `content/content_generation_rules.md` with the new section-as-unit format + author-declared `section.nodes` sequence + L1–L4 cap + single-FK question targeting (Phase 1, done).
- Update `apps/mobile/CLAUDE.md` (or root `CLAUDE.md`) with the new layout under `apps/mobile/app/session/` and `apps/mobile/src/features/session/` (Phase 8).
- Mark A.6 Phase 5 (Review tab) as superseded in its plan frontmatter (Phase 8).
- Update v1 plan home-screen section to point at this plan (Phase 8).

## Sources & references

### Origin

- **Brainstorm document:** [docs/brainstorms/2026-05-07-main-screen-and-core-loop-brainstorm.md](../brainstorms/2026-05-07-main-screen-and-core-loop-brainstorm.md). Key decisions carried forward: linear curriculum + no Review tab, polymorphic node renderer, sequential mastery gates, cross-branch every 2 sections, no-numbers home, always-celebratory rewards.
- **Planning conversation refinements:** schema pivot to DB-backed sections + questions (single-FK, m2m deferred), cognitive ladder cap at L1–L4, author-declared `section.nodes` sequence (variable per section), branches demoted to UI metadata, existing user data nuked, content fetch online-required with warm cache.

### Internal references

- A.6 Phase 1 cognitive_level + body_blocks design (mostly superseded, but the ladder concept carries forward at L1–L4): `docs/plans/2026-05-06-feat-a6-leveled-mastery-review-tab-plan.md`.
- Existing lesson player (to be replaced): `apps/mobile/app/lesson/[id].tsx`.
- Existing home (to be replaced): `apps/mobile/app/index.tsx`.
- MCQ component (kept, promoted): `apps/mobile/src/features/lesson/MCQ.tsx`.
- Content authoring rules: `content/content_generation_rules_v4.md`.

### External references (added during deepening)

- [Supabase RLS performance + best practices](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv) — `(select auth.uid())` wrapping, index-on-user_id requirement
- [Supabase RLS USING vs WITH CHECK](https://supabase.com/docs/guides/troubleshooting/rls-simplified-BJTcS8) — why `WITH CHECK` matters on UPDATE
- [Supabase pg_jsonschema](https://supabase.com/docs/guides/database/extensions/pg_jsonschema) — CHECK-constraint shape validation
- [Postgres multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html) — composite-key ordering rules
- [Expo SDK 54 changelog](https://expo.dev/changelog/sdk-54) — `expo-av` deprecation in favor of `expo-audio`
- [react-native-mmkv StorageBenchmark](https://github.com/mrousavy/StorageBenchmark) — AsyncStorage vs MMKV perf reference
- [Expo async-storage ↔ SDK 54 (issue #43757)](https://github.com/expo/expo/issues/43757) — version pin requirement
- [Reanimated 4 performance guide](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/) — worklet vs JS-thread placement
- [TanStack Query offline + persistence](https://tanstack.com/query/v4/docs/framework/react/guides/network-mode) — referenced as the alternative to outbox-in-Zustand if mutations grow beyond 1
- [Zod v4 error formatting](https://zod.dev/) — `z.prettifyError()` / `z.treeifyError()` / `z.flattenError()`

### Superseded plans

- [docs/plans/2026-05-06-feat-a6-leveled-mastery-review-tab-plan.md](2026-05-06-feat-a6-leveled-mastery-review-tab-plan.md) — Phase 5 (Review tab) is superseded; Phases 1–4 partially shipped foundations are mostly thrown away on cutover (concept/lesson schema gone).
- [docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md](2026-04-24-feat-cooking-fundamentals-app-v1-plan.md) — home-screen section updated by this plan.

🤖 100% Claude (in conversation with Alberto)
