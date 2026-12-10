-- Research phone approval tests, part 4: the migration applied again after the rollback. Nothing from before is
-- lost or changed, and a repeat of a phone rating is refused again.
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'

select t_ok(t_count($$select * from public.t_before_rollback except select id, option_id, user_id, kind, rating, symptoms, good, suggest, winner,
                      note, created_at, synced_at, result, style from public.tc_ratings$$) = 0,
  're-applied: every rating from before the rollback is still there, unchanged');
select t_ok(t_count($$select * from public.t_before_migration except select id, option_id, user_id, kind, rating, symptoms, good, suggest, winner,
                      note, created_at, synced_at, result, style from public.tc_ratings$$) = 0,
  're-applied: every rating from before the first migration is still there, unchanged');
:as_bill
insert into public.tc_ratings (option_id, kind, rating, client_id, mix_fp) values ('1-10-5-3', 'rate', 5, 'aaaaaaaa-0000-4000-8000-0000000000b1', 'fp');
select t_ok(public.t_code($$insert into public.tc_ratings (option_id, kind, rating, client_id) values ('1-10-5-3', 'rate', 5, 'aaaaaaaa-0000-4000-8000-0000000000b1')$$) = '23505',
  're-applied: a repeat is refused again');
reset role;
drop table public.t_before_rollback;
drop table public.t_before_migration;
