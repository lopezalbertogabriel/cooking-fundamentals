-- A.5 round 2 — track which lessons a user has completed.
--
-- Append-only via composite-PK upsert with ON CONFLICT DO NOTHING:
-- replaying a lesson doesn't create duplicate rows. Used by the home
-- screen's lock-state computation (a lesson with non-empty
-- requires_lesson_ids is locked until every prereq has a row here).
--
-- No UPDATE / DELETE policies — once you've completed a lesson, the
-- record is permanent. To replay, the user simply taps it again; the
-- lesson player's playAgain resets in-session state without writing
-- a new completion row.

create table public.lesson_completion (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  lesson_id    text        not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.lesson_completion enable row level security;

create policy "lesson_completion_select_own"
  on public.lesson_completion for select
  using (auth.uid() = user_id);

create policy "lesson_completion_insert_own"
  on public.lesson_completion for insert
  with check (auth.uid() = user_id);
