-- A tiny stand-in for the parts of Festival Radar's Supabase database that the Arrivals beta migration relies on, so
-- the migration and its access tests run on a plain local PostgreSQL (supabase/tests/run_arrivals_tests.sh), never
-- on the live project. Copies of the live definitions as of 5 Dec 2026 (admins, profiles, is_admin, tc_*).

do $$ begin   -- roles belong to the whole server, so a second run finds them already there
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
-- Supabase: the signed-in user's id from the request's JWT
create function auth.uid() returns uuid language sql stable
as $$ select nullif(coalesce(current_setting('request.jwt.claims', true), '{}')::json->>'sub', '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;

create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz default now());
alter table public.admins enable row level security;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text);
alter table public.profiles enable row level security;
create policy profiles_self on public.profiles for select to authenticated using (id = (select auth.uid()));

create function public.is_admin() returns boolean language sql stable security definer set search_path to ''
as $$ select exists (select 1 from public.admins a where a.user_id = (select auth.uid())); $$;

create table public.tc_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);
create function public.tc_allowed() returns boolean language sql stable security definer set search_path to ''
as $$ select public.is_admin() or exists (select 1 from public.tc_access a where a.user_id = (select auth.uid())); $$;
create table public.tc_songs (id integer primary key, title text not null);
alter table public.tc_access enable row level security;
alter table public.tc_songs enable row level security;
create policy tc_access_read on public.tc_access for select to authenticated using ((select public.is_admin()) or user_id = (select auth.uid()));
create policy tc_songs_read on public.tc_songs for select to authenticated using ((select public.tc_allowed()));

create function public.tc_members() returns json language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(json_agg(json_build_object(
      'id', p.id, 'name', coalesce(p.display_name, 'Member'),
      'admin', exists (select 1 from public.admins a where a.user_id = p.id),
      'access', exists (select 1 from public.tc_access t where t.user_id = p.id)) order by p.display_name), '[]'::json)
    from public.profiles p);
end; $$;
create function public.tc_set_access(p_user uuid, p_on boolean) returns void language plpgsql security definer set search_path to ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_on then insert into public.tc_access (user_id, granted_by) values (p_user, (select auth.uid())) on conflict (user_id) do nothing;
  else delete from public.tc_access where user_id = p_user; end if;
end; $$;
revoke execute on function public.tc_members() from public, anon;
revoke execute on function public.tc_set_access(uuid, boolean) from public, anon;
revoke execute on function public.tc_allowed() from public, anon;

-- Supabase creates this publication for Realtime (empty until tables are added)
create publication supabase_realtime;
