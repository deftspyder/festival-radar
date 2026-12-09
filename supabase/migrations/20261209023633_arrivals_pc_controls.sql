-- Arrivals: Retry and Auto on the phone control the owner's Tower Control PC; the PC's mode and next-retry countdown
-- show on the phone (Bill, 9 Dec 2026: "Yes, phone controls PC").
-- One row per member, theirs alone (row level security, as ar_prefs). Two halves:
--   * The member's phone writes only the request columns: want_auto (+ want_auto_at) when Auto is switched, and
--     retry_req_at when Retry is pressed. Column grants stop a member writing the PC's half.
--   * The linked PC (secret key) writes only its own half: auto, mode, next_retry_at, waiting, pc_at. Short values
--     only: no error text, file names or folders.
-- The PC reads only its linked account's row and acts on a request newer than the last one it handled, so this is a
-- second inbound path next to the owner's own picks; other members' rows are never read.
-- Rollback: rollback_arrivals_pc_controls.sql (drops the table; nothing else changes).
create table public.ar_pc (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  want_auto boolean,
  want_auto_at timestamptz,
  retry_req_at timestamptz,
  auto boolean,
  mode text check (mode is null or mode in ('automatic', 'manual', 'csv')),
  next_retry_at timestamptz,
  waiting integer check (waiting is null or waiting between 0 and 100000),
  pc_at timestamptz
);

alter table public.ar_pc enable row level security;
create policy ar_pc_own on public.ar_pc for all to authenticated
  using ((select public.ar_allowed()) and user_id = (select auth.uid()))
  with check ((select public.ar_allowed()) and user_id = (select auth.uid()));

revoke all on public.ar_pc from anon, authenticated;
grant select, delete on public.ar_pc to authenticated;
grant insert (user_id, want_auto, want_auto_at, retry_req_at) on public.ar_pc to authenticated;
grant update (user_id, want_auto, want_auto_at, retry_req_at) on public.ar_pc to authenticated;   -- user_id: so an upsert works; RLS keeps it the member's own
grant all on public.ar_pc to service_role;

alter publication supabase_realtime add table public.ar_pc;
