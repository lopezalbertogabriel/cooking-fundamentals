-- Phase 3-min step 5a — learning-engine backend foundation.
--
-- Two tables:
--
-- 1. review_log — append-only attempt log. One row per (attempt × concept
--    reinforced). The composite primary key (attempt_id, concept_id) makes
--    client retries idempotent: the client generates attempt_id once and
--    re-sends on network failure; ON CONFLICT DO NOTHING is a no-op.
--    No UPDATE / DELETE policies → those operations 403 via RLS.
--
-- 2. user_concept_state — current mastery state per user × concept.
--    Driven from review_log by the app (no DB trigger; mastery rule lives
--    in TypeScript so we can test and evolve it without a migration).
--
-- Concept ids reference the in-app content bundle. There's no FK because
-- the bundle ships in the app, not the DB. Cross-ref validation happens
-- in the content loader at app load.

create table public.review_log (
  attempt_id            uuid        not null,
  concept_id            text        not null,
  user_id               uuid        not null references auth.users (id) on delete cascade,
  quiz_item_id          text        not null,
  content_version_hash  text        not null,
  correct               boolean     not null,
  response_ms           integer     not null check (response_ms >= 0),
  session_id            uuid        not null,
  submitted_at          timestamptz not null default now(),
  primary key (attempt_id, concept_id)
);

-- Mastery queries: "last N rows for (user, concept), newest first."
create index review_log_user_concept_time_idx
  on public.review_log (user_id, concept_id, submitted_at desc);

-- RLS
alter table public.review_log enable row level security;

create policy "review_log_select_own"
  on public.review_log for select
  using (auth.uid() = user_id);

create policy "review_log_insert_own"
  on public.review_log for insert
  with check (auth.uid() = user_id);

-- Intentionally no UPDATE / DELETE policies — review_log is append-only.
-- The Supabase REST layer will return 403 for those operations.


create table public.user_concept_state (
  user_id          uuid        not null references auth.users (id) on delete cascade,
  concept_id       text        not null,
  correct_streak   integer     not null default 0,
  total_seen       integer     not null default 0,
  total_correct    integer     not null default 0,
  last_seen_at     timestamptz,
  mastered_at      timestamptz,
  needs_review     boolean     not null default false,
  updated_at       timestamptz  not null default now(),
  primary key (user_id, concept_id)
);

alter table public.user_concept_state enable row level security;

create policy "user_concept_state_select_own"
  on public.user_concept_state for select
  using (auth.uid() = user_id);

create policy "user_concept_state_insert_own"
  on public.user_concept_state for insert
  with check (auth.uid() = user_id);

create policy "user_concept_state_update_own"
  on public.user_concept_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Reuse the set_updated_at function from the profiles migration to keep
-- updated_at fresh on every UPDATE.
create trigger user_concept_state_set_updated_at
  before update on public.user_concept_state
  for each row execute function public.set_updated_at();
