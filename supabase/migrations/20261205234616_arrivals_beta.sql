-- Arrivals beta: Tower Control's Beatport chart review, for Festival Radar members Bill invites.
--
-- Same pattern as Tower Control Research (tc_*): Festival Radar's own accounts and admins, an invite list that only
-- an admin changes, and row level security on every table.
--   * Shared chart data (ar_charts, ar_tracks, ar_entries) is written only by Tower Control's sync on Bill's PC
--     (tower/arrivals_share.py, secret key, bypasses RLS). Members only read it.
--   * Each member's own data (ar_subs, ar_prefs, ar_reviews, ar_review_log) is theirs alone: user_id = auth.uid().
--     The PC never reads it, so a member's picks never reach Bill's own Arrivals, Mornye or library.
--   * ar_config.sharing_on is the master switch. While it is off (the default) only admins can open Arrivals, even
--     for people already on the invite list. Turn it on only after Beatport's written permission:
--         select public.ar_set_config(p_sharing_on => true);
--   * Taking someone off the list (or turning sharing off) blocks their next request: every policy calls
--     ar_allowed(), which reads the list each time.
-- Changes nothing that exists, apart from tc_members(), which gains an "arrivals" flag for the People list.

-- ---------------------------------------------------------------- settings and access

create table public.ar_config (
  id smallint primary key default 1 check (id = 1),
  sharing_on boolean not null default false,
  max_users integer not null default 10 check (max_users between 0 and 1000),
  max_charts integer not null default 10 check (max_charts between 0 and 200),
  updated_at timestamptz not null default now()
);
insert into public.ar_config default values;

create table public.ar_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);

create or replace function public.ar_allowed()
returns boolean language sql stable security definer set search_path to ''
as $$
  select (select auth.uid()) is not null and (public.is_admin() or (
    coalesce((select c.sharing_on from public.ar_config c where c.id = 1), false)
    and exists (select 1 from public.ar_access a where a.user_id = (select auth.uid()))));
$$;

-- what the page needs to know about the signed-in member, in one call
create or replace function public.ar_me()
returns json language sql stable security definer set search_path to ''
as $$
  select json_build_object('allowed', public.ar_allowed(), 'admin', public.is_admin(),
    'invited', exists (select 1 from public.ar_access a where a.user_id = (select auth.uid())),
    'sharing_on', coalesce((select c.sharing_on from public.ar_config c where c.id = 1), false),
    'max_charts', (select c.max_charts from public.ar_config c where c.id = 1));
$$;

create or replace function public.ar_set_access(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path to ''
as $$
declare lim integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_on then
    if exists (select 1 from public.ar_access where user_id = p_user) then return; end if;
    select max_users into lim from public.ar_config where id = 1;
    if (select count(*) from public.ar_access) >= lim then
      raise exception 'The Arrivals beta is full (% people). Raise max_users or turn someone off first.', lim;
    end if;
    insert into public.ar_access (user_id, granted_by) values (p_user, (select auth.uid())) on conflict (user_id) do nothing;
  else
    delete from public.ar_access where user_id = p_user;
  end if;
end; $$;

create or replace function public.ar_set_config(p_sharing_on boolean default null, p_max_users integer default null,
                                                p_max_charts integer default null)
returns json language plpgsql security definer set search_path to ''
as $$
declare r public.ar_config;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.ar_config set sharing_on = coalesce(p_sharing_on, sharing_on), max_users = coalesce(p_max_users, max_users),
    max_charts = coalesce(p_max_charts, max_charts), updated_at = now() where id = 1 returning * into r;
  return row_to_json(r);
end; $$;

-- the People list on Research (research.html) shows both switches; this only adds the "arrivals" flag
create or replace function public.tc_members()
returns json language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(json_agg(json_build_object(
      'id', p.id, 'name', coalesce(p.display_name, 'Member'),
      'admin', exists (select 1 from public.admins a where a.user_id = p.id),
      'access', exists (select 1 from public.tc_access t where t.user_id = p.id),
      'arrivals', exists (select 1 from public.ar_access t where t.user_id = p.id)) order by p.display_name), '[]'::json)
    from public.profiles p);
end; $$;

-- ---------------------------------------------------------------- shared chart data (written by the PC only)

create table public.ar_charts (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,80}$'),
  name text not null,
  genre_id integer,
  hype boolean not null default false,
  sort integer not null default 0,
  updated_at timestamptz            -- when its positions were last read; null = listed but never fetched yet
);

create table public.ar_tracks (
  id bigint primary key,            -- Beatport track id
  title text not null,
  mix text, artists text, remixers text, label text, genre text, release text, release_date text, length text,
  bpm real, key text, camelot text, isrc text,
  url text check (url is null or url ~ '^https://www\.beatport\.com/'),
  art_url text, waveform_url text,
  preview_url text, preview_start_ms integer, preview_end_ms integer,
  sections jsonb,                   -- Smart Audition results in preview time (ms from the preview's start), or null
  updated_at timestamptz not null default now()
);

create table public.ar_entries (
  chart text not null references public.ar_charts(slug) on delete cascade,
  track_id bigint not null references public.ar_tracks(id) on delete cascade,
  position integer not null check (position between 1 and 200),
  movement text, peak integer, first_seen date,
  primary key (chart, track_id)
);
create index ar_entries_track on public.ar_entries (track_id);

-- ---------------------------------------------------------------- each member's own data

create table public.ar_subs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chart text not null check (chart ~ '^[a-z0-9-]{1,80}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, chart)
);

create table public.ar_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  prefs jsonb not null default '{}' check (jsonb_typeof(prefs) = 'object' and pg_column_size(prefs) <= 4096),
  updated_at timestamptz not null default now()
);

create table public.ar_reviews (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  track_id bigint not null references public.ar_tracks(id),
  verdict text not null check (verdict in ('want', 'maybe', 'pass')),
  chart text check (chart is null or chart ~ '^[a-z0-9-]{1,80}$'),
  decided_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

create table public.ar_review_log (       -- review history: every pick, change and undo (verdict null = cleared)
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id bigint not null,
  verdict text,
  chart text,
  at timestamptz not null default now()
);
create index ar_review_log_user on public.ar_review_log (user_id, at desc);

create or replace function public.ar_subs_limit()
returns trigger language plpgsql security definer set search_path to ''
as $$
declare lim integer;
begin
  select max_charts into lim from public.ar_config where id = 1;
  if (select count(*) from public.ar_subs where user_id = new.user_id) >= lim then
    raise exception 'You can follow up to % charts. Unfollow one first.', lim;
  end if;
  return new;
end; $$;
create trigger ar_subs_limit before insert on public.ar_subs for each row execute function public.ar_subs_limit();

create or replace function public.ar_log_review()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.ar_review_log (user_id, track_id, verdict, chart) values (old.user_id, old.track_id, null, old.chart);
    return old;
  end if;
  if tg_op = 'UPDATE' and new.verdict is not distinct from old.verdict and new.chart is not distinct from old.chart then
    return new;
  end if;
  insert into public.ar_review_log (user_id, track_id, verdict, chart) values (new.user_id, new.track_id, new.verdict, new.chart);
  return new;
end; $$;
create trigger ar_reviews_log after insert or update or delete on public.ar_reviews
  for each row execute function public.ar_log_review();

create or replace function public.ar_touch()
returns trigger language plpgsql set search_path to ''
as $$ begin new.updated_at := now(); return new; end; $$;
create trigger ar_prefs_touch before update on public.ar_prefs for each row execute function public.ar_touch();

-- ---------------------------------------------------------------- row level security

alter table public.ar_config enable row level security;
alter table public.ar_access enable row level security;
alter table public.ar_charts enable row level security;
alter table public.ar_tracks enable row level security;
alter table public.ar_entries enable row level security;
alter table public.ar_subs enable row level security;
alter table public.ar_prefs enable row level security;
alter table public.ar_reviews enable row level security;
alter table public.ar_review_log enable row level security;

-- ar_config: no policy (read through ar_me(), changed through ar_set_config())
create policy ar_access_read on public.ar_access for select to authenticated
  using ((select public.is_admin()) or user_id = (select auth.uid()));

create policy ar_charts_read on public.ar_charts for select to authenticated using ((select public.ar_allowed()));
create policy ar_tracks_read on public.ar_tracks for select to authenticated using ((select public.ar_allowed()));
create policy ar_entries_read on public.ar_entries for select to authenticated using ((select public.ar_allowed()));

create policy ar_subs_own on public.ar_subs for all to authenticated
  using ((select public.ar_allowed()) and user_id = (select auth.uid()))
  with check ((select public.ar_allowed()) and user_id = (select auth.uid()));
create policy ar_prefs_own on public.ar_prefs for all to authenticated
  using ((select public.ar_allowed()) and user_id = (select auth.uid()))
  with check ((select public.ar_allowed()) and user_id = (select auth.uid()));
create policy ar_reviews_own on public.ar_reviews for all to authenticated
  using ((select public.ar_allowed()) and user_id = (select auth.uid()))
  with check ((select public.ar_allowed()) and user_id = (select auth.uid()));
create policy ar_review_log_read on public.ar_review_log for select to authenticated
  using ((select public.ar_allowed()) and user_id = (select auth.uid()));

-- ---------------------------------------------------------------- grants

revoke all on public.ar_config, public.ar_access, public.ar_charts, public.ar_tracks, public.ar_entries,
  public.ar_subs, public.ar_prefs, public.ar_reviews, public.ar_review_log from anon;
revoke insert, update, delete, truncate on public.ar_config, public.ar_access, public.ar_charts, public.ar_tracks,
  public.ar_entries, public.ar_review_log from authenticated;
revoke truncate on public.ar_subs, public.ar_prefs, public.ar_reviews from authenticated;

revoke execute on function public.ar_allowed() from public, anon;
revoke execute on function public.ar_me() from public, anon;
revoke execute on function public.ar_set_access(uuid, boolean) from public, anon;
revoke execute on function public.ar_set_config(boolean, integer, integer) from public, anon;
revoke execute on function public.ar_subs_limit() from public, anon, authenticated;
revoke execute on function public.ar_log_review() from public, anon, authenticated;
revoke execute on function public.ar_touch() from public, anon, authenticated;
grant execute on function public.ar_allowed() to authenticated;
grant execute on function public.ar_me() to authenticated;
grant execute on function public.ar_set_access(uuid, boolean) to authenticated;
grant execute on function public.ar_set_config(boolean, integer, integer) to authenticated;
