-- Research phone approval tests, part 2: after supabase/migrations/20261210120000_research_approval.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_pc 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); end $$; set role service_role;'
\set as_anon 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{}'', false); end $$; set role anon;'
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
\set as_olly 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"44444444-4444-4444-4444-444444444444"}'', false); end $$; set role authenticated;'
\set as_rita 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"55555555-5555-5555-5555-555555555555"}'', false); end $$; set role authenticated;'

-- ---------------------------------------------------------------- what was there is untouched
:as_pc
select t_ok(t_count('select * from public.tc_ratings') = 7, 'every rating from before is still there');
select t_ok(t_count($$select id, option_id, user_id, kind, rating, symptoms, good, suggest, winner, note, created_at, synced_at, result, style
                      from public.tc_ratings except select * from public.t_before_migration$$) = 0
        and t_count($$select * from public.t_before_migration except select id, option_id, user_id, kind, rating, symptoms, good, suggest,
                      winner, note, created_at, synced_at, result, style from public.tc_ratings$$) = 0,
  'every column of every rating from before is exactly as it was (4s, 5s, applied, waiting, members)');
select t_ok((select count(*) = 3 from public.tc_ratings where rating = 5) and (select count(*) = 1 from public.tc_ratings where rating = 4 and result->>'outcome' = 'refine'),
  'the 5s and the applied 4 are unchanged');
select t_ok(t_count('select * from public.tc_ratings where client_id is null and mix_fp is null') = 7, 'old ratings have no phone id and no version');
select t_ok((select result->>'outcome' = 'approved' and rating = 5 from public.tc_ratings where note = 'before the update'), 'an applied rating keeps its rating and result');

-- ---------------------------------------------------------------- the page from before the update still works
:as_bill
select t_ok(t_count('select id,option_id,user_id,kind,rating,winner,symptoms,good,suggest,note,style,created_at,synced_at,result from public.tc_ratings') = 7,
  'the old page''s exact read (its column list) works on the new table');
insert into public.tc_ratings (option_id, kind, rating) values ('11-1-5-2', 'rate', 4);
insert into public.tc_ratings (option_id, kind, rating) values ('11-1-5-2', 'rate', 4);
select t_ok(t_count('select * from public.tc_ratings where option_id = ''11-1-5-2''') = 2, 'ratings without a phone id never clash (the old page keeps working)');

-- ---------------------------------------------------------------- a rating with a phone id arrives once
insert into public.tc_ratings (option_id, kind, rating, client_id, mix_fp)
  values ('1-10-5-3', 'rate', 5, 'aaaaaaaa-0000-4000-8000-000000000001', '9c1d0e5a77b3f210');
select t_ok(public.t_code($$insert into public.tc_ratings (option_id, kind, rating, client_id, mix_fp)
  values ('1-10-5-3', 'rate', 5, 'aaaaaaaa-0000-4000-8000-000000000001', '9c1d0e5a77b3f210')$$) = '23505',
  'the same rating sent again is refused as a repeat (23505), which the page reads as already sent');
select t_ok(public.t_code($$insert into public.tc_ratings (option_id, kind, rating, client_id)
  values ('1-10-5-3', 'rate', 1, 'aaaaaaaa-0000-4000-8000-000000000001')$$) = '23505',
  'a phone id cannot be used again for a different rating');
select t_ok(t_count('select * from public.tc_ratings where client_id = ''aaaaaaaa-0000-4000-8000-000000000001''') = 1, 'one rating, one row');
select t_ok((select rating = 5 and mix_fp = '9c1d0e5a77b3f210' and synced_at is null and user_id = '11111111-1111-1111-1111-111111111111'
  from public.tc_ratings where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'the row is the first send, with the version heard, waiting for the PC');
insert into public.tc_ratings (option_id, kind, client_id) values ('1-10-5-3', 'skip', 'aaaaaaaa-0000-4000-8000-000000000002');
select t_ok(t_count('select * from public.tc_ratings where client_id is not null') = 2, 'another phone id is another row');
select t_refused($$insert into public.tc_ratings (option_id, rating, client_id, mix_fp) values ('1-10-5-3', 5, 'aaaaaaaa-0000-4000-8000-000000000003', repeat('x', 65))$$,
  'a version longer than 64 characters is refused');

-- ---------------------------------------------------------------- each person has their own ids; nobody writes for another
:as_rita
insert into public.tc_ratings (option_id, kind, rating, client_id) values ('1-10-5-3', 'rate', 4, 'aaaaaaaa-0000-4000-8000-000000000001');
select t_ok(t_count('select * from public.tc_ratings where client_id = ''aaaaaaaa-0000-4000-8000-000000000001''') = 2, 'the same id from another person is their own rating: it cannot block Bill''s');
select t_refused($$insert into public.tc_ratings (option_id, rating, client_id, user_id) values ('1-10-5-3', 5, 'aaaaaaaa-0000-4000-8000-000000000009', '11111111-1111-1111-1111-111111111111')$$,
  'a member cannot add a rating as Bill');
select t_refused($$insert into public.tc_ratings (option_id, rating, client_id, synced_at) values ('1-10-5-3', 5, 'aaaaaaaa-0000-4000-8000-000000000009', now())$$,
  'a member cannot add a rating already marked applied');
select t_refused($$insert into public.tc_ratings (option_id, rating, client_id, result) values ('1-10-5-3', 5, 'aaaaaaaa-0000-4000-8000-000000000009', '{"outcome":"approved"}')$$,
  'a member cannot add a rating with a result');
select t_refused($$update public.tc_ratings set rating = 5, mix_fp = 'other' where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, 'a member cannot change a rating or its version afterwards');
select t_refused($$update public.tc_ratings set client_id = null$$, 'a member cannot clear phone ids');
select t_refused($$delete from public.tc_ratings$$, 'a member cannot delete ratings');
:as_bill
select t_refused($$update public.tc_ratings set synced_at = now(), result = '{"outcome":"approved"}' where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  'not even the admin''s phone can mark a rating applied: only the PC does');
:as_olly
select t_refused($$insert into public.tc_ratings (option_id, rating, client_id) values ('1-10-5-3', 5, 'aaaaaaaa-0000-4000-8000-000000000008')$$, 'someone without Research access cannot rate');
select t_ok(t_count('select * from public.tc_ratings') = 0, 'someone without Research access reads no ratings');
:as_anon
select t_refused($$insert into public.tc_ratings (option_id, rating, client_id, user_id) values ('1-10-5-3', 5, 'aaaaaaaa-0000-4000-8000-000000000007', '11111111-1111-1111-1111-111111111111')$$, 'anon cannot rate');
select t_refused('select * from public.tc_ratings', 'anon cannot read ratings');

-- ---------------------------------------------------------------- the PC: who may approve, held ratings, the queue
:as_pc
select t_ok(t_count('select * from public.tc_ratings where synced_at is null') = 10, 'the PC sees every rating that waits');
select t_ok((select count(*) = 1 from public.admins a join public.tc_ratings r on r.user_id = a.user_id where r.client_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'the PC can tell the admin''s rating from a member''s with the same id: only the admin''s can approve');
update public.tc_ratings set synced_at = now(), result = '{"outcome":"stale","rating":5,"message":"This mix changed on your PC after you heard it."}'
  where client_id = 'aaaaaaaa-0000-4000-8000-000000000001' and user_id = '11111111-1111-1111-1111-111111111111';
select t_ok((select rating = 5 and result->>'outcome' = 'stale' and mix_fp = '9c1d0e5a77b3f210' from public.tc_ratings
  where client_id = 'aaaaaaaa-0000-4000-8000-000000000001' and user_id = '11111111-1111-1111-1111-111111111111'),
  'a rating of an outdated version is kept with its rating and flagged, not removed');
insert into public.tc_meta (key, value) values ('approval', '{"v":1,"sets":[{"id":"set_x","name":"Friday","joins":2,"ready":1,"left":1}],"queue":[]}')
  on conflict (key) do update set value = excluded.value, updated_at = now();
:as_bill
select t_ok((select value->'sets'->0->>'name' = 'Friday' from public.tc_meta where key = 'approval'), 'the admin''s phone reads the approval queue the PC wrote');
select t_ok(public.t_code($$insert into public.tc_ratings (option_id, kind, rating, client_id) values ('1-10-5-3', 'rate', 5, 'aaaaaaaa-0000-4000-8000-000000000001')$$) = '23505',
  'a held rating still blocks a repeat of itself: listening again is a new rating with a new id');
select t_refused($$update public.tc_meta set value = '{}' where key = 'approval'$$, 'a phone cannot change the queue');
select t_refused($$insert into public.tc_meta (key, value) values ('approval2', '{}')$$, 'a phone cannot write tc_meta');
:as_olly
select t_ok(t_count('select * from public.tc_meta') = 0, 'someone without Research access cannot read the queue');

-- what the rollback test compares against
reset role;
create table public.t_before_rollback as select id, option_id, user_id, kind, rating, symptoms, good, suggest, winner, note, created_at, synced_at, result, style from public.tc_ratings;
