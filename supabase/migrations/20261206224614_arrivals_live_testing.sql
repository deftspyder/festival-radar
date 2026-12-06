-- Arrivals Live Testing: a per-person permission, set by an admin in the People list on Research (research.html).
--
-- Someone with it opens the latest deployed Arrivals even while the general beta (ar_config.sharing_on) is off,
-- with their own subscriptions, picks, Wanted list and settings (the same user_id = auth.uid() policies as everyone).
-- They read the same shared chart data any allowed member reads; nothing new is exposed.
--   * Off for everyone by default: the table starts empty. Only an admin adds or removes someone.
--   * Enforced in the database: ar_allowed(), which every Arrivals policy calls, checks this list on every request,
--     so turning it off locks the person out on their very next call.
--   * General beta access (ar_access + sharing_on) is unchanged and stays off.
--   * Counts against the same max_users ceiling as the beta invite list (people on either list, counted once).

create table public.ar_live_testers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);
alter table public.ar_live_testers enable row level security;
create policy ar_live_testers_read on public.ar_live_testers for select to authenticated
  using ((select public.is_admin()) or user_id = (select auth.uid()));
revoke all on public.ar_live_testers from anon;
revoke insert, update, delete, truncate on public.ar_live_testers from authenticated;

create or replace function public.ar_allowed()
returns boolean language sql stable security definer set search_path to ''
as $$
  select (select auth.uid()) is not null and (public.is_admin()
    or exists (select 1 from public.ar_live_testers l where l.user_id = (select auth.uid()))
    or (coalesce((select c.sharing_on from public.ar_config c where c.id = 1), false)
        and exists (select 1 from public.ar_access a where a.user_id = (select auth.uid()))));
$$;

create or replace function public.ar_me()
returns json language sql stable security definer set search_path to ''
as $$
  select json_build_object('allowed', public.ar_allowed(), 'admin', public.is_admin(),
    'invited', exists (select 1 from public.ar_access a where a.user_id = (select auth.uid())),
    'live', exists (select 1 from public.ar_live_testers l where l.user_id = (select auth.uid())),
    'sharing_on', coalesce((select c.sharing_on from public.ar_config c where c.id = 1), false),
    'max_charts', (select c.max_charts from public.ar_config c where c.id = 1));
$$;

create or replace function public.ar_set_live_testing(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path to ''
as $$
declare lim integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_on then
    if exists (select 1 from public.ar_live_testers where user_id = p_user) then return; end if;
    select max_users into lim from public.ar_config where id = 1;
    if not exists (select 1 from public.ar_access where user_id = p_user)
       and (select count(*) from (select user_id from public.ar_access union select user_id from public.ar_live_testers) x) >= lim then
      raise exception 'Arrivals is full (% people). Raise max_users or turn someone off first.', lim;
    end if;
    insert into public.ar_live_testers (user_id, granted_by) values (p_user, (select auth.uid())) on conflict (user_id) do nothing;
  else
    delete from public.ar_live_testers where user_id = p_user;
  end if;
end; $$;

-- the People list gains a "live" flag beside "access" (Research) and "arrivals" (beta invite)
create or replace function public.tc_members()
returns json language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select coalesce(json_agg(json_build_object(
      'id', p.id, 'name', coalesce(p.display_name, 'Member'),
      'admin', exists (select 1 from public.admins a where a.user_id = p.id),
      'access', exists (select 1 from public.tc_access t where t.user_id = p.id),
      'arrivals', exists (select 1 from public.ar_access t where t.user_id = p.id),
      'live', exists (select 1 from public.ar_live_testers t where t.user_id = p.id)) order by p.display_name), '[]'::json)
    from public.profiles p);
end; $$;

revoke execute on function public.ar_set_live_testing(uuid, boolean) from public, anon;
grant execute on function public.ar_set_live_testing(uuid, boolean) to authenticated;
