-- Tower Control on the phone: sets (24 Dec 2026). NOT APPLIED YET. Rename the file to the applied version once it is.
--
-- Two new tables, nothing else changes. Both are the owner's alone (is_admin()): people with Research access see
-- neither. Contract: docs/contracts/phone-sets.md in the tower-control repo.
--   tc_sets       what the PC publishes: one row per set, and the row "_shared". Only the PC (secret key) writes.
--   tc_set_edits  what the phone asks for. The owner adds own rows and reads them back; only the PC marks a row as
--                 handled (synced_at, result). unique (user_id, client_id): an edit that is sent again after the
--                 database already had it is refused (23505), which the page reads as "already sent".
-- One statement block: a second apply is refused as a whole.
begin;
create table public.tc_sets (
  id text primary key check (char_length(id) <= 64),
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.tc_set_edits (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null,
  set_id text not null check (char_length(set_id) <= 64),
  kind text not null check (kind = any (array['edit', 'undo', 'save', 'create', 'plan', 'use_plan'])),
  payload jsonb not null default '{}' check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 65536),
  created_at timestamptz not null default now(),
  synced_at timestamptz,
  result jsonb,
  constraint tc_set_edits_client_key unique (user_id, client_id)
);
create index tc_set_edits_unsynced on public.tc_set_edits (id) where synced_at is null;
alter table public.tc_sets enable row level security;
alter table public.tc_set_edits enable row level security;
revoke all on public.tc_sets, public.tc_set_edits from anon, authenticated;
grant select on public.tc_sets to authenticated;
grant select, insert on public.tc_set_edits to authenticated;
grant all on public.tc_sets, public.tc_set_edits to service_role;
create policy tc_sets_read on public.tc_sets for select to authenticated using ((select public.is_admin()));
create policy tc_set_edits_read on public.tc_set_edits for select to authenticated
  using ((select public.is_admin()) and user_id = (select auth.uid()));
create policy tc_set_edits_add on public.tc_set_edits for insert to authenticated
  with check ((select public.is_admin()) and user_id = (select auth.uid()) and synced_at is null and result is null);
commit;
