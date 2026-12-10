-- Research phone approval tests, part 3: after supabase/rollbacks/rollback_research_approval.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'

select t_ok(t_count($$select 1 from information_schema.columns where table_schema = 'public' and table_name = 'tc_ratings' and column_name in ('client_id', 'mix_fp')$$) = 0,
  'rollback: the two columns are gone');
select t_ok(t_count($$select 1 from pg_constraint where conname in ('tc_ratings_client_key', 'tc_ratings_mix_fp_check')$$) = 0, 'rollback: their constraints are gone');
select t_ok(t_count($$select 1 from pg_indexes where schemaname = 'public' and tablename = 'tc_ratings'$$) = 3, 'rollback: the indexes are the three from before');
select t_ok(t_count($$select id, option_id, user_id, kind, rating, symptoms, good, suggest, winner, note, created_at, synced_at, result, style
                      from public.tc_ratings except select * from public.t_before_rollback$$) = 0
        and t_count($$select * from public.t_before_rollback except select id, option_id, user_id, kind, rating, symptoms, good, suggest, winner,
                      note, created_at, synced_at, result, style from public.tc_ratings$$) = 0
        and t_count('select * from public.tc_ratings') = (select count(*) from public.t_before_rollback),
  'rollback: no rating is lost or changed, also the ones made after the update');
select t_ok(t_count($$select 1 from pg_policies where schemaname = 'public' and tablename = 'tc_ratings'$$) = 2, 'rollback: the two policies are as before');
:as_bill
insert into public.tc_ratings (option_id, kind, rating) values ('1-10-4-4', 'rate', 4);
select t_ok(t_count('select * from public.tc_ratings where option_id = ''1-10-4-4'' and rating = 4') = 1, 'rollback: rating works as it did before the update');
select t_ok(public.t_code($$insert into public.tc_ratings (option_id, rating, client_id) values ('1-10-4-4', 4, 'aaaaaaaa-0000-4000-8000-00000000000a')$$) = '42703',
  'rollback: the phone id column no longer exists (the page then sends without it)');
reset role;

