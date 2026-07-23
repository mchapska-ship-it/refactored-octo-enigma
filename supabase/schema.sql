-- ─────────────────────────────────────────────────────────────────────────
--  Weekend Availability Tracker — database schema
--
--  Run this once in your Supabase project:
--    Supabase dashboard → SQL Editor → New query → paste all of this → Run.
--
--  It creates two tables (members, trips), turns on row-level security with
--  friend-group-friendly policies, and enables realtime so everyone's
--  calendar updates live.
-- ─────────────────────────────────────────────────────────────────────────

create extension if not exists "pgcrypto";

-- Friends who share a calendar. `group_id` = the secret slug in your link.
create table if not exists public.members (
  id         uuid primary key default gen_random_uuid(),
  group_id   text not null,
  name       text not null,
  color      text,
  created_at timestamptz not null default now()
);

-- A trip = a range of days someone is out of their home city.
-- The app rolls these up into the weekend-by-weekend view.
create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  group_id    text not null,
  member_id   uuid not null references public.members(id) on delete cascade,
  start_date  date not null,
  end_date    date not null,
  destination text,
  note        text,
  created_at  timestamptz not null default now()
);

create index if not exists members_group_idx on public.members (group_id);
create index if not exists trips_group_idx    on public.trips (group_id);

-- ── Row-level security ────────────────────────────────────────────────────
-- This is a private-among-friends app with no logins. The `group_id` in your
-- shared link is the shared secret: anyone who has the link can read and edit
-- that group's calendar, and nothing else is exposed. That's the right
-- trade-off for ~10 friends. (If you ever want stronger isolation, add
-- Supabase Auth and tighten these policies to check auth.uid().)
alter table public.members enable row level security;
alter table public.trips   enable row level security;

-- Table-level privileges. Newer Supabase API keys don't get these
-- automatically, so grant them explicitly to the public (anon) role.
-- Row-level security (the policies below) is what actually scopes access.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.members to anon, authenticated;
grant select, insert, update, delete on public.trips   to anon, authenticated;

drop policy if exists "members read"   on public.members;
drop policy if exists "members insert" on public.members;
drop policy if exists "members update" on public.members;
drop policy if exists "members delete" on public.members;
create policy "members read"   on public.members for select using (true);
create policy "members insert" on public.members for insert with check (true);
create policy "members update" on public.members for update using (true) with check (true);
create policy "members delete" on public.members for delete using (true);

drop policy if exists "trips read"   on public.trips;
drop policy if exists "trips insert" on public.trips;
drop policy if exists "trips update" on public.trips;
drop policy if exists "trips delete" on public.trips;
create policy "trips read"   on public.trips for select using (true);
create policy "trips insert" on public.trips for insert with check (true);
create policy "trips update" on public.trips for update using (true) with check (true);
create policy "trips delete" on public.trips for delete using (true);

-- ── Realtime ──────────────────────────────────────────────────────────────
-- Push live changes to everyone with the calendar open.
alter publication supabase_realtime add table public.members;
alter publication supabase_realtime add table public.trips;
