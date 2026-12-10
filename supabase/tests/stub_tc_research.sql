-- The rest of Tower Control Research's tables for the local tests (stub_supabase.sql has tc_access, tc_songs and
-- tc_allowed). Copies of the live definitions as of 10 Dec 2026, read from the live catalog (columns, defaults,
-- checks, indexes, policies), no data. The original migrations (tower_control_research and after) are not in
-- this repo.
create table public.tc_ratings (
  id bigint generated always as identity primary key,
  option_id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'rate' check (kind = any (array['rate', 'suggest', 'compare', 'clear', 'request', 'skip'])),
  rating integer check (rating >= 1 and rating <= 5),
  symptoms text[] not null default '{}',
  good text[] not null default '{}',
  suggest text[] not null default '{}',
  winner text check (winner = any (array['new', 'old', 'same'])),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  synced_at timestamptz,
  result jsonb,
  style text
);
create index tc_ratings_option on public.tc_ratings (option_id);
create index tc_ratings_unsynced on public.tc_ratings (created_at) where synced_at is null;
alter table public.tc_ratings enable row level security;
create policy tc_ratings_read on public.tc_ratings for select to authenticated using ((select public.tc_allowed()));
create policy tc_ratings_add on public.tc_ratings for insert to authenticated
  with check ((select public.tc_allowed()) and user_id = (select auth.uid()) and synced_at is null and result is null);

create table public.tc_meta (key text primary key, value jsonb not null default '{}', updated_at timestamptz not null default now());
alter table public.tc_meta enable row level security;
create policy tc_meta_read on public.tc_meta for select to authenticated using ((select public.tc_allowed()));
