-- Research phone approval tests, part 1: the database as it is live today, before the migration. Run by
-- supabase/tests/run_research_tests.sh on a throwaway local database. Every check raises, and stops the run, if it fails.
-- People: Bill (admin), Rita (Research access), Olly (Festival Radar member, not invited).

\set ON_ERROR_STOP 1
\set QUIET 1

create function public.t_ok(cond boolean, what text) returns void language plpgsql
as $$ begin if cond is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok  %', what; end $$;
-- runs sql as the current role and passes only if it is refused (an error, or a write that touched no row)
create function public.t_refused(sql text, what text) returns void language plpgsql
as $$
declare n bigint;
begin
  begin
    execute sql;
    get diagnostics n = row_count;
  exception when others then
    raise notice 'ok  % (refused: %)', what, left(sqlerrm, 80);
    return;
  end;
  if n = 0 then raise notice 'ok  % (no rows touched)', what; return; end if;
  raise exception 'FAILED: % (it was allowed, % rows)', what, n;
end $$;
create function public.t_count(sql text) returns bigint language plpgsql
as $$ declare n bigint; begin execute 'select count(*) from (' || sql || ') x' into n; return n; end $$;
-- the error code a statement fails with ('' when it works): the page tells a repeat (23505) from other refusals
create function public.t_code(sql text) returns text language plpgsql
as $$ begin execute sql; return ''; exception when others then return sqlstate; end $$;

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'bill@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'olly@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'rita@example.test');
insert into public.profiles (id, display_name) values
  ('11111111-1111-1111-1111-111111111111', 'Bill'), ('44444444-4444-4444-4444-444444444444', 'Olly'),
  ('55555555-5555-5555-5555-555555555555', 'Rita');
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.tc_access (user_id) values ('55555555-5555-5555-5555-555555555555');

\set as_pc 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); end $$; set role service_role;'
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
\set as_rita 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"55555555-5555-5555-5555-555555555555"}'', false); end $$; set role authenticated;'

-- ratings made before the update: by the admin and by a member, one already applied by the PC
:as_bill
insert into public.tc_ratings (option_id, kind, rating, note) values ('1-10-4-4', 'rate', 5, 'before the update');
insert into public.tc_ratings (option_id, kind, rating) values ('1-10-4-4', 'rate', 5);     -- today a repeat is a second row
insert into public.tc_ratings (option_id, kind) values ('10-15-4-4', 'skip');
insert into public.tc_ratings (option_id, kind, rating, symptoms, good, suggest, note, style)
  values ('10-15-4-4', 'rate', 4, '{moment}', '{smooth}', '{echo}', 'a 4: refine it', 'echo');
insert into public.tc_ratings (option_id, kind, winner) values ('10-15-4-4', 'compare', 'new');
:as_rita
insert into public.tc_ratings (option_id, kind, rating) values ('1-10-4-4', 'rate', 3);
insert into public.tc_ratings (option_id, kind, rating) values ('10-15-4-4', 'rate', 5);   -- a member's 5 (not an approval)
:as_pc
update public.tc_ratings set synced_at = now(), result = '{"outcome":"approved"}' where note = 'before the update';
update public.tc_ratings set synced_at = now(), result = '{"outcome":"refine","rating":4}' where note = 'a 4: refine it';
select t_ok(t_count('select * from public.tc_ratings') = 7, 'before the migration: 7 ratings (4s and 5s, applied and waiting), a repeat is stored twice');
reset role;
-- every column of every row as it was, for the comparisons after the migration and after the rollback
create table public.t_before_migration as select * from public.tc_ratings;
