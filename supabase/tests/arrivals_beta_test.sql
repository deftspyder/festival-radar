-- Access tests for the Arrivals beta migration. Run by supabase/tests/run_arrivals_tests.sh on a throwaway local
-- database (stub_supabase.sql + the migration). Every check raises, and stops the run, if it fails.
-- People: Bill (admin), Ana and Ben (invited), Olly (Festival Radar member, not invited), Rita (Research only).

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

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'bill@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'ana@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'ben@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'olly@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'rita@example.test');
insert into public.profiles (id, display_name) values
  ('11111111-1111-1111-1111-111111111111', 'Bill'), ('22222222-2222-2222-2222-222222222222', 'Ana'),
  ('33333333-3333-3333-3333-333333333333', 'Ben'), ('44444444-4444-4444-4444-444444444444', 'Olly'),
  ('55555555-5555-5555-5555-555555555555', 'Rita');
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.tc_access (user_id) values ('55555555-5555-5555-5555-555555555555');
insert into public.tc_songs (id, title) values (1, 'Research song');

\set as_pc 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); end $$; set role service_role;'
\set as_anon 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{}'', false); end $$; set role anon;'
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
\set as_ana 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"22222222-2222-2222-2222-222222222222"}'', false); end $$; set role authenticated;'
\set as_ben 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"33333333-3333-3333-3333-333333333333"}'', false); end $$; set role authenticated;'
\set as_olly 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"44444444-4444-4444-4444-444444444444"}'', false); end $$; set role authenticated;'
\set as_rita 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"55555555-5555-5555-5555-555555555555"}'', false); end $$; set role authenticated;'

-- ---------------------------------------------------------------- the PC pushes synthetic chart data
:as_pc
insert into public.ar_charts (slug, name, genre_id, hype, updated_at) values
  ('top-100', 'Top 100 (all genres)', null, false, now()), ('tech-house', 'Tech House', 11, false, now()),
  ('tech-house-hype', 'Tech House (Hype)', 11, true, null);
insert into public.ar_tracks (id, title, mix, artists, url, preview_url, preview_start_ms, preview_end_ms, sections) values
  (900001, 'Synthetic One', 'Extended Mix', 'Test Artist', 'https://www.beatport.com/track/synthetic-one/900001',
   'https://geo-samples.beatport.com/track/x.LOFI.mp3', 40000, 160000, '[{"label":"drop","start_ms":30000,"end_ms":60000}]'),
  (900002, 'Synthetic Two', 'Original Mix', 'Test Artist', 'https://www.beatport.com/track/synthetic-two/900002', null, null, null, null);
insert into public.ar_entries (chart, track_id, position, movement, first_seen) values
  ('top-100', 900001, 1, 'NEW', current_date), ('tech-house', 900002, 3, '+2', current_date);
select t_ok(t_count('select * from public.ar_tracks') = 2, 'the PC (secret key) can write and read shared chart data');

-- ---------------------------------------------------------------- not signed in
:as_anon
select t_refused('select * from public.ar_tracks', 'anon cannot read tracks');
select t_refused('select * from public.ar_reviews', 'anon cannot read picks');
select t_refused('select public.ar_allowed()', 'anon cannot call ar_allowed');
select t_refused('select public.ar_set_access(''44444444-4444-4444-4444-444444444444'', true)', 'anon cannot grant access');

-- ---------------------------------------------------------------- sharing is off by default
:as_bill
select t_ok(public.ar_allowed(), 'admin can open Arrivals while sharing is off');
select t_ok(t_count('select * from public.ar_tracks') = 2, 'admin reads shared tracks');
select public.ar_set_access('22222222-2222-2222-2222-222222222222', true);
select public.ar_set_access('33333333-3333-3333-3333-333333333333', true);
select t_ok((select (m->>'arrivals')::boolean from json_array_elements(public.tc_members()) m where m->>'name' = 'Ana'),
            'People list shows Ana switched on for Arrivals');
select t_ok((select not (m->>'access')::boolean from json_array_elements(public.tc_members()) m where m->>'name' = 'Ana'),
            'Arrivals access does not switch on Research');
select t_ok((select (m->>'access')::boolean and not (m->>'arrivals')::boolean from json_array_elements(public.tc_members()) m where m->>'name' = 'Rita'),
            'Research access does not switch on Arrivals');

:as_ana
select t_ok(not public.ar_allowed(), 'invited member is still locked out while sharing is off');
select t_ok((public.ar_me()->>'invited')::boolean and not (public.ar_me()->>'sharing_on')::boolean, 'ar_me says invited, sharing off');
select t_ok(t_count('select * from public.ar_tracks') = 0, 'invited member sees no tracks while sharing is off');
select t_refused('insert into public.ar_subs (chart) values (''top-100'')', 'invited member cannot subscribe while sharing is off');

-- ---------------------------------------------------------------- only an admin changes the switch and the list
select t_refused('select public.ar_set_config(p_sharing_on => true)', 'a member cannot turn sharing on');
select t_refused('select public.ar_set_access(''44444444-4444-4444-4444-444444444444'', true)', 'a member cannot grant access');
select t_refused('select public.tc_members()', 'a member cannot list members');
select t_refused('insert into public.ar_access (user_id) values (''44444444-4444-4444-4444-444444444444'')', 'a member cannot write ar_access directly');
select t_refused('update public.ar_config set sharing_on = true', 'a member cannot write ar_config directly');

:as_bill
select public.ar_set_config(p_sharing_on => true) \g /dev/null

-- ---------------------------------------------------------------- invited members, sharing on
:as_ana
select t_ok(public.ar_allowed(), 'invited member can open Arrivals once sharing is on');
select t_ok(t_count('select * from public.ar_entries') = 2, 'invited member reads chart positions');
select t_ok(t_count('select * from public.ar_charts') = 3, 'invited member reads the chart list');
insert into public.ar_subs (chart) values ('top-100'), ('tech-house');
insert into public.ar_reviews (track_id, verdict, chart) values (900001, 'want', 'top-100'), (900002, 'maybe', 'tech-house');
update public.ar_reviews set verdict = 'pass' where track_id = 900002;
delete from public.ar_reviews where track_id = 900002;
insert into public.ar_prefs (prefs) values ('{"preset":"rapid","volume":0.8}');
update public.ar_prefs set prefs = '{"preset":"full"}';
select t_ok(t_count('select * from public.ar_review_log') = 4, 'review history keeps every pick, change and undo (4)');
select t_ok(t_count('select * from public.ar_review_log where verdict is null') = 1, 'an undo is logged as cleared');
select t_refused('insert into public.ar_reviews (user_id, track_id, verdict) values (''33333333-3333-3333-3333-333333333333'', 900002, ''want'')',
                 'a member cannot write a pick as someone else');
select t_refused('insert into public.ar_reviews (track_id, verdict) values (900002, ''love'')', 'only want, maybe or pass');
select t_refused('insert into public.ar_reviews (track_id, verdict) values (123, ''want'')', 'a pick must be a known track');
select t_refused('insert into public.ar_prefs (prefs) values (''[1,2]'') on conflict (user_id) do update set prefs = excluded.prefs', 'preferences must be an object');
select t_refused('update public.ar_prefs set prefs = jsonb_build_object(''x'', repeat(''y'', 5000))', 'preferences are size capped');
select t_refused('insert into public.ar_tracks (id, title) values (1, ''x'')', 'a member cannot add tracks');
select t_refused('update public.ar_tracks set title = ''x''', 'a member cannot change tracks');
select t_refused('delete from public.ar_entries', 'a member cannot delete chart positions');
select t_refused('insert into public.ar_review_log (user_id, track_id, verdict) values (''22222222-2222-2222-2222-222222222222'', 900001, ''want'')',
                 'a member cannot write history directly');
select t_ok(t_count('select * from public.tc_songs') = 0, 'an Arrivals member reads no Research rows');
select t_ok(t_count('select * from public.ar_access') = 1, 'a member sees only their own access row');

:as_ben
select t_ok(t_count('select * from public.ar_reviews') = 0, 'Ben cannot see Ana''s picks');
select t_ok(t_count('select * from public.ar_subs') = 0, 'Ben cannot see Ana''s subscriptions');
select t_ok(t_count('select * from public.ar_prefs') = 0, 'Ben cannot see Ana''s preferences');
select t_ok(t_count('select * from public.ar_review_log') = 0, 'Ben cannot see Ana''s history');
select t_refused('update public.ar_reviews set verdict = ''pass''', 'Ben cannot change Ana''s picks');
select t_refused('delete from public.ar_subs', 'Ben cannot delete Ana''s subscriptions');
insert into public.ar_reviews (track_id, verdict) values (900001, 'pass');
select t_ok(t_count('select * from public.ar_reviews') = 1, 'Ben''s own pick is separate from Ana''s');

-- ---------------------------------------------------------------- outsiders
:as_olly
select t_ok(not public.ar_allowed(), 'a member who was not invited cannot open Arrivals');
select t_ok(t_count('select * from public.ar_tracks') = 0, 'not invited: no tracks');
select t_refused('insert into public.ar_subs (chart) values (''top-100'')', 'not invited: cannot subscribe');
:as_rita
select t_ok(not public.ar_allowed(), 'Research access alone does not open Arrivals');
select t_ok(t_count('select * from public.tc_songs') = 1, 'Research still works for Research members');

-- ---------------------------------------------------------------- limits
:as_bill
select public.ar_set_config(p_max_users => 2, p_max_charts => 2) \g /dev/null
select t_refused('select public.ar_set_access(''44444444-4444-4444-4444-444444444444'', true)', 'the beta stops at max_users');
select public.ar_set_access('22222222-2222-2222-2222-222222222222', true);   -- already on: not refused when full
:as_ana
select t_refused('insert into public.ar_subs (chart) values (''tech-house-hype'')', 'a member stops at max_charts subscriptions');
delete from public.ar_subs where chart = 'tech-house';
insert into public.ar_subs (chart) values ('tech-house-hype');
select t_ok(t_count('select * from public.ar_subs') = 2, 'after unfollowing one, another can be followed');

-- ---------------------------------------------------------------- revoking is immediate
:as_bill
select public.ar_set_access('22222222-2222-2222-2222-222222222222', false);
:as_ana
select t_ok(not public.ar_allowed(), 'revoked: locked out on the very next call');
select t_ok(t_count('select * from public.ar_tracks') = 0, 'revoked: no tracks');
select t_ok(t_count('select * from public.ar_reviews') = 0, 'revoked: cannot read own old picks');
select t_refused('insert into public.ar_reviews (track_id, verdict) values (900002, ''want'')', 'revoked: cannot add picks');
:as_bill
select public.ar_set_config(p_sharing_on => false) \g /dev/null
:as_ben
select t_ok(not public.ar_allowed() and t_count('select * from public.ar_entries') = 0, 'sharing off again: every invited member is locked out at once');

-- ---------------------------------------------------------------- Arrivals Live Testing (per person, sharing stays off)
:as_bill
select public.ar_set_config(p_max_users => 10) \g /dev/null
select t_ok(not (public.ar_me()->>'sharing_on')::boolean, 'live testing: general sharing is off');
:as_olly
select t_ok(not public.ar_allowed() and not (public.ar_me()->>'live')::boolean, 'live testing is off by default');
select t_refused('select public.ar_set_live_testing(''44444444-4444-4444-4444-444444444444'', true)', 'a member cannot give themselves live testing');
select t_refused('insert into public.ar_live_testers (user_id) values (''44444444-4444-4444-4444-444444444444'')', 'a member cannot write ar_live_testers directly');
:as_anon
select t_refused('select public.ar_set_live_testing(''44444444-4444-4444-4444-444444444444'', true)', 'anon cannot grant live testing');
:as_bill
select public.ar_set_live_testing('44444444-4444-4444-4444-444444444444', true);
select t_ok((select (m->>'live')::boolean from json_array_elements(public.tc_members()) m where m->>'name' = 'Olly'), 'People list shows Olly as a live tester');
:as_olly
select t_ok(public.ar_allowed() and (public.ar_me()->>'live')::boolean, 'live tester can open Arrivals while sharing is off');
select t_ok(t_count('select * from public.ar_entries') > 0, 'live tester reads the shared charts');
insert into public.ar_subs (chart) values ('top-100');
insert into public.ar_reviews (track_id, verdict) values (900001, 'want');
select t_ok(t_count('select * from public.ar_subs') = 1 and t_count('select * from public.ar_reviews') = 1, 'live tester keeps own subscriptions and picks');
:as_ben
select t_ok(not public.ar_allowed(), 'an invited member without live testing stays locked out');
:as_bill
select public.ar_set_live_testing('44444444-4444-4444-4444-444444444444', false);
:as_olly
select t_ok(not public.ar_allowed() and t_count('select * from public.ar_reviews') = 0, 'live testing revoked: locked out on the very next call');

-- ---------------------------------------------------------------- Got it: a member marks their own Want acquired
:as_bill
select public.ar_set_live_testing('44444444-4444-4444-4444-444444444444', true);
:as_olly
update public.ar_reviews set acquired_at = now() where track_id = 900001 and user_id = '44444444-4444-4444-4444-444444444444';
select t_ok(t_count('select * from public.ar_reviews where acquired_at is not null') = 1, 'a member can mark their own Want acquired');
:as_ben
select t_refused('update public.ar_reviews set acquired_at = now()', 'nobody else can mark it');
:as_bill
select public.ar_set_live_testing('44444444-4444-4444-4444-444444444444', false);

-- ---------------------------------------------------------------- the owner's PC reports Wanted progress (8 Dec 2026)
reset role;
select count(*) as n_log from public.ar_review_log \gset
-- (as the table owner: the PC's secret key bypasses row level security)
update public.ar_reviews set pc_status = 'downloading', pc_status_at = now() where track_id = 900001 and user_id = '44444444-4444-4444-4444-444444444444';
select t_ok(t_count('select * from public.ar_reviews where pc_status = ''downloading'' and user_id = ''44444444-4444-4444-4444-444444444444''') = 1, 'the PC (secret key) can set Wanted progress');
select t_ok(t_count('select * from public.ar_review_log') = :n_log, 'progress alone adds nothing to the pick log');
select t_refused('update public.ar_reviews set pc_status = ''C:\\Music'' where track_id = 900001', 'progress is a short key, never text or a path');

-- ---------------------------------------------------------------- the PC only ever reads which charts are followed
:as_pc
select t_ok(t_count('select distinct chart from public.ar_subs') = 2, 'the PC can read the union of followed charts');
reset role;
select t_ok(t_count($$select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
  and tablename in ('ar_review_log', 'ar_reviews')$$) = 2, 'picks and Wanted progress are published for Realtime');
select t_ok((select is_nullable = 'YES' from information_schema.columns where table_schema = 'public'
  and table_name = 'ar_entries' and column_name = 'position'), 'a track off the chart keeps its entry with no position');

-- ---------------------------------------------------------------- phone Retry / Auto for the owner's PC (9 Dec 2026)
:as_bill
insert into public.ar_pc (want_auto, want_auto_at) values (false, now());
insert into public.ar_pc (user_id, retry_req_at) values ('11111111-1111-1111-1111-111111111111', now())
  on conflict (user_id) do update set user_id = excluded.user_id, retry_req_at = excluded.retry_req_at;   -- the phone's upsert
update public.ar_pc set want_auto = true, want_auto_at = now();
select t_refused('update public.ar_pc set user_id = ''22222222-2222-2222-2222-222222222222''', 'a member can''t hand their row to someone else');
select t_ok(t_count('select * from public.ar_pc where want_auto and retry_req_at is not null') = 1, 'the owner''s phone asks for Retry and Auto on its own row');
select t_refused('update public.ar_pc set auto = true', 'a member can''t write the PC''s half (auto)');
select t_refused('update public.ar_pc set mode = ''automatic'', next_retry_at = now()', 'a member can''t write the PC''s half (mode, countdown)');
:as_ben
select t_ok(t_count('select * from public.ar_pc') = 0, 'another member never sees it');
:as_ana
select t_ok(t_count('select * from public.ar_pc') = 0, 'nor does an allowed member');
:as_pc
update public.ar_pc set auto = true, mode = 'automatic', next_retry_at = now() + interval '40 seconds', waiting = 3, pc_at = now()
  where user_id = '11111111-1111-1111-1111-111111111111';
select t_ok(t_count('select * from public.ar_pc where mode = ''automatic'' and waiting = 3') = 1, 'the PC (secret key) writes its mode, countdown and waiting count');
select t_refused('update public.ar_pc set mode = ''C:\\Music''', 'the mode is one of three words, never text or a path');
:as_bill
select t_ok(t_count('select * from public.ar_pc where auto and next_retry_at is not null') = 1, 'the owner''s phone reads what the PC wrote');
reset role;
select t_ok(t_count($$select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
  and tablename = 'ar_pc'$$) = 1, 'the PC controls row is published for Realtime');
:as_pc
update public.ar_pc set owned = array[101, 102]::bigint[] where user_id = '11111111-1111-1111-1111-111111111111';
:as_bill
select t_ok(t_count('select * from public.ar_pc where owned = array[101, 102]::bigint[]') = 1, 'the owner''s phone reads which tracks the PC says they own');
select t_refused('update public.ar_pc set owned = array[1]::bigint[]', 'a member can''t write the owned list');

-- ---------------------------------------------------------------- Reviewed music (26 Dec 2026)
insert into public.ar_reviews (track_id, verdict) values (900001, 'want') on conflict (user_id, track_id) do update set verdict = 'want';
reset role;
select count(*) as n_log from public.ar_review_log \gset
:as_bill
update public.ar_reviews set sent = '{"mornye": "2026-12-27T05:00:00.000Z"}' where track_id = 900001;
select t_ok(t_count('select * from public.ar_reviews where sent ? ''mornye''') = 1, 'a member marks their own song as sent');
select t_refused('update public.ar_reviews set sent = ''[1]''', 'sent is an object');
select t_refused('update public.ar_pc set used = ''{}''', 'a member can''t write which songs are in sets');
:as_ana
select t_ok(t_count('select * from public.ar_reviews where sent is not null') = 0, 'nobody else sees what was sent');
:as_pc
update public.ar_pc set used = '{"_at": "2026-12-27T05:00:00Z", "900001": {"in": ["Rooftop"], "e": 7}}' where user_id = '11111111-1111-1111-1111-111111111111';
:as_bill
select t_ok(t_count('select * from public.ar_pc where used -> ''900001'' ->> ''e'' = ''7''') = 1, 'the owner''s phone reads which songs are in sets');
reset role;
select t_ok(t_count('select * from public.ar_review_log') = :n_log, 'sending adds nothing to the pick log');
\o
\echo 'All Arrivals beta access tests passed.'
