-- Create profiles table that extends auth.users with app-specific data.
-- One row per user. Created automatically by trigger on auth.users insert
-- so the client never has to remember to insert a profile manually.
--
-- For Milestone A this carries only identity-shape columns. XP / streak /
-- skill-journal columns land in their respective phases.

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone    text not null default 'UTC',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Row-Level Security
alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- INSERT policy is defensive — the signup trigger below uses SECURITY
-- DEFINER so it bypasses RLS, but we keep this in case a recovery flow
-- ever needs the client to self-create a missing profile row.
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create a profile on signup. SECURITY DEFINER runs the function as
-- the function owner (postgres), bypassing RLS for the insert.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at fresh on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
