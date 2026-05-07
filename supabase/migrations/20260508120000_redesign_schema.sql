-- Phase 0 of the main-screen / core-loop redesign.
--
-- Drops the concept/lesson-shaped tables (review_log, user_concept_state,
-- lesson_completion). Test data only at this point — the cutover is
-- destructive by design.
--
-- Replaces them with a section-shaped schema:
--   sections           — curriculum unit (theory + author-declared node sequence)
--   questions          — independent question pool
--   question_sections  — m2m, with denormalized cognitive_level for hot-path queries
--   curriculum_meta    — singleton row holding content_hash for cache invalidation
--   user_path_state    — per-user current node + cross-branch counter
--   user_section_state — per-user section mastery
--   review_log         — append-only attempt log, keyed by (attempt_id, question_id)
--
-- See plan: docs/plans/2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md

-- ─────────────────────────────────────────────────────────────────
-- 0. Drop the old shape. Order respects FKs.
-- ─────────────────────────────────────────────────────────────────

drop table if exists public.lesson_completion;
drop table if exists public.review_log;
drop table if exists public.user_concept_state;

-- ─────────────────────────────────────────────────────────────────
-- 1. Extensions used below.
-- ─────────────────────────────────────────────────────────────────

create extension if not exists pg_jsonschema;
create extension if not exists moddatetime;

-- ─────────────────────────────────────────────────────────────────
-- 2. Content tables (public-read, service-role write).
-- ─────────────────────────────────────────────────────────────────

create table public.sections (
  id           text primary key,                   -- s_<descriptive_name>
  ordinal      integer not null unique,            -- linear curriculum order
  branch       text,                               -- "salt" / "fat" / "acid" / "heat" — UI metadata
  title        text not null,
  body_blocks  jsonb not null,                     -- [{title, body}, ...]
  nodes        jsonb not null,                     -- ordered node sequence (see CHECK below)
  sources      text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  -- Shape-validate the node sequence at the DB layer (defense in depth on
  -- top of the seed validator). First entry must be theory; subsequent
  -- entries are practice with level ∈ [1,4].
  constraint sections_nodes_shape check (
    json_matches_schema(
      '{
        "type": "array",
        "minItems": 1,
        "items": {
          "oneOf": [
            { "type": "object", "required": ["kind"],
              "properties": { "kind": { "const": "theory" } } },
            { "type": "object", "required": ["kind", "level"],
              "properties": {
                "kind":  { "const": "practice" },
                "level": { "type": "integer", "minimum": 1, "maximum": 4 }
              } }
          ]
        }
      }'::json,
      nodes
    )
  )
);

create table public.questions (
  id              text primary key,                -- q_<descriptive_name>
  type            text not null check (type = 'mcq'),
  cognitive_level smallint not null check (cognitive_level between 1 and 4),
  stem            text not null,
  options         jsonb not null,                  -- [string, string, string, string]
  correct_index   smallint not null check (correct_index between 0 and 3),
  explanation     text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Lock options to a 4-string array.
  constraint questions_options_shape check (
    json_matches_schema(
      '{ "type": "array", "minItems": 4, "maxItems": 4, "items": { "type": "string", "minLength": 1 } }'::json,
      options
    )
  )
);

-- m2m. cognitive_level is denormalized so the hot runtime query
-- (3 questions for section_id = X at level = N) is a single composite
-- index scan, no join lookup.
create table public.question_sections (
  question_id     text not null references public.questions(id) on delete cascade,
  section_id      text not null references public.sections(id)  on delete cascade,
  cognitive_level smallint not null,
  primary key (section_id, question_id)
);

create index question_sections_hot_idx
  on public.question_sections (section_id, cognitive_level, question_id);
create index question_sections_question_idx
  on public.question_sections (question_id);

-- Singleton row holding the current content hash. Seed script writes
-- this; client checks meta before refetching the full curriculum.
create table public.curriculum_meta (
  id           smallint primary key check (id = 1),  -- enforce singleton
  content_hash text not null,
  updated_at   timestamptz not null default now()
);
insert into public.curriculum_meta (id, content_hash) values (1, '') on conflict do nothing;

-- ─────────────────────────────────────────────────────────────────
-- 3. User-state tables (own-rows-only).
-- ─────────────────────────────────────────────────────────────────

create table public.user_path_state (
  user_id                     uuid primary key references auth.users(id) on delete cascade,
  current_node_id             text not null,
  sections_since_cross_branch smallint not null default 0
    check (sections_since_cross_branch between 0 and 1),
  updated_at                  timestamptz not null default now()
);

create table public.user_section_state (
  user_id      uuid not null references auth.users(id) on delete cascade,
  section_id   text not null references public.sections(id) on delete cascade,
  mastered_at  timestamptz,
  needs_review boolean not null default false,
  updated_at   timestamptz not null default now(),
  primary key (user_id, section_id)
);

create index user_section_state_user_idx on public.user_section_state(user_id);

-- review_log: append-only attempt log. Idempotent per (attempt_id, question_id).
-- section_id is nullable because cross_branch attempts aren't scoped to one section.
create table public.review_log (
  attempt_id      uuid not null,
  question_id     text not null references public.questions(id),
  user_id         uuid not null references auth.users(id) on delete cascade,
  section_id      text references public.sections(id),
  cognitive_level smallint not null check (cognitive_level between 1 and 4),
  correct         boolean not null,
  response_ms     integer,
  session_id      text,
  submitted_at    timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create index review_log_user_idx
  on public.review_log(user_id);
create index review_log_user_section_correct_idx
  on public.review_log(user_id, section_id, cognitive_level)
  where correct = true;

-- ─────────────────────────────────────────────────────────────────
-- 4. RLS — public-read content, own-rows user state.
--
-- Wrap auth.uid() in (select ...) so the planner runs it once per
-- statement instead of once per row.
-- ─────────────────────────────────────────────────────────────────

alter table public.sections          enable row level security;
alter table public.questions         enable row level security;
alter table public.question_sections enable row level security;
alter table public.curriculum_meta   enable row level security;

create policy "sections readable by authed"
  on public.sections for select to authenticated using (true);
create policy "questions readable by authed"
  on public.questions for select to authenticated using (true);
create policy "question_sections readable by authed"
  on public.question_sections for select to authenticated using (true);
create policy "curriculum_meta readable by authed"
  on public.curriculum_meta for select to authenticated using (true);
-- No insert/update/delete policies — only service_role writes (RLS-bypass).

alter table public.user_path_state    enable row level security;
alter table public.user_section_state enable row level security;
alter table public.review_log         enable row level security;

-- review_log is append-only. Force RLS even for the table owner, and
-- revoke update/delete grants entirely (belt + suspenders).
alter table public.review_log force row level security;
revoke update, delete on public.review_log from authenticated, anon;

create policy "user_path_state own select" on public.user_path_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_path_state own insert" on public.user_path_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_path_state own update" on public.user_path_state
  for update to authenticated
  using      ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_section_state own select" on public.user_section_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_section_state own insert" on public.user_section_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_section_state own update" on public.user_section_state
  for update to authenticated
  using      ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "review_log own select" on public.review_log
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "review_log own insert" on public.review_log
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- intentionally no update/delete policies (revoked above too).

-- ─────────────────────────────────────────────────────────────────
-- 5. updated_at triggers via moddatetime.
-- ─────────────────────────────────────────────────────────────────

create trigger sections_updated_at
  before update on public.sections
  for each row execute procedure moddatetime(updated_at);

create trigger questions_updated_at
  before update on public.questions
  for each row execute procedure moddatetime(updated_at);

create trigger curriculum_meta_updated_at
  before update on public.curriculum_meta
  for each row execute procedure moddatetime(updated_at);

create trigger user_path_state_updated_at
  before update on public.user_path_state
  for each row execute procedure moddatetime(updated_at);

create trigger user_section_state_updated_at
  before update on public.user_section_state
  for each row execute procedure moddatetime(updated_at);
