-- Phone sets tests, after supabase/rollbacks/rollback_phone_sets.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
select t_ok(to_regclass('public.tc_sets') is null and to_regclass('public.tc_set_edits') is null, 'rollback: both tables are gone');
select t_ok(t_count($$select 1 from pg_policies where tablename in ('tc_sets', 'tc_set_edits')$$) = 0, 'rollback: and their policies');
select t_ok(to_regclass('public.tc_ratings') is not null and to_regclass('public.tc_meta') is not null, 'rollback: Research is as before');
