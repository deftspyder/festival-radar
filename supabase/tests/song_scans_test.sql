-- Song scans tests: after the song scans migration. Bill (admin), Rita (Research access), Olly (not invited), from research_approval_before.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_pc 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); end $$; set role service_role;'
\set as_anon 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{}'', false); end $$; set role anon;'
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
\set as_rita 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"55555555-5555-5555-5555-555555555555"}'', false); end $$; set role authenticated;'
-- a possible scan: 120 BPM, 64 s, 32 bars, two sections; `change` is laid over info and rec to spoil it
create function t_info(change jsonb default '{}') returns jsonb language sql as $$ select '{"title":"T","bpm":120,"duration":64,"cam":"8A","unsure":[]}'::jsonb || change $$;
create function t_rec(change jsonb default '{}') returns jsonb language sql as $$
  with b as (select jsonb_agg(0.5) x from generate_series(1, 32)), c as (select jsonb_agg(0.5) x from generate_series(1, 12)), m as (select jsonb_agg(-20.5) x from generate_series(1, 20))
  select jsonb_build_object('bpm', 120, 'duration', 64, 'n_bars', 32, 'bar_energy', b.x, 'bar_vocal', b.x, 'bar_bass', b.x, 'novelty', b.x, 'sections', jsonb_build_array(
    jsonb_build_object('start_s', 0, 'bars', 16, 'chroma', c.x, 'mfcc', m.x), jsonb_build_object('start_s', 32, 'bars', 16, 'chroma', c.x, 'mfcc', m.x))) || change from b, c, m $$;
grant execute on function t_info, t_rec to anon, authenticated, service_role;
\set put 'insert into public.tc_scans (song, made_by, v, info, rec) values '

select t_ok((select relrowsecurity from pg_class where oid = 'public.tc_scans'::regclass), 'row security is on');
:as_pc
insert into public.tc_scans (user_id, song, made_by, v, info, rec) values
  ('11111111-1111-1111-1111-111111111111', 'a.flac|9', 'pc', 2, t_info(), t_rec()),
  ('11111111-1111-1111-1111-111111111111', 'odd.flac|9', 'pc', 2, '{"bpm":20}', '{}'),
  ('55555555-5555-5555-5555-555555555555', 'a.flac|9', 'pc', 2, t_info(), t_rec());
insert into public.tc_scans (user_id, song, made_by, v, info, rec) values ('11111111-1111-1111-1111-111111111111', 'a.flac|9', 'pc', 3, t_info(), t_rec())
  on conflict (user_id, song, made_by) do update set v = excluded.v, info = excluded.info, rec = excluded.rec;
select t_ok((select v = 3 from public.tc_scans where user_id = '11111111-1111-1111-1111-111111111111' and song = 'a.flac|9'), 'the PC sends a scan, and sends it again');

update public.tc_scans set fp = 'AQAD_x-9' where song = 'a.flac|9';
select t_ok(t_code($$update public.tc_scans set fp = 'not a fingerprint!' where song = 'a.flac|9'$$) = '23514', 'the PC adds a fingerprint; something else is refused');

:as_bill
select t_ok(t_count('select * from public.tc_scans') = 2, 'the phone reads its own account''s scans and nobody else''s');
insert into public.tc_scans (song, made_by, v, info, rec) values ('a.flac|9', 'phone', 1, t_info('{"title":"mine"}'), t_rec()), ('b.mp3|5', 'phone', 1, '{"error":"Under a minute"}', null);
insert into public.tc_scans (song, made_by, v, info, rec) values ('a.flac|9', 'phone', 2, t_info(), t_rec())
  on conflict (user_id, song, made_by) do update set song = excluded.song, made_by = excluded.made_by, v = excluded.v, info = excluded.info, rec = excluded.rec;
select t_ok((select array_agg(made_by || v order by made_by) = '{pc3,phone2}' from public.tc_scans where song = 'a.flac|9'), 'a phone adds a scan and replaces it; the PC''s scan of the song stays as it is');
select t_refused($$insert into public.tc_scans (song, made_by, v, info, rec) values ('c|1', 'pc', 1, t_info(), t_rec())$$, 'a phone cannot say it is the PC');
update public.tc_scans set v = 9 where made_by = 'pc';
select t_ok(t_count('select * from public.tc_scans where v = 9') = 0, 'nor change a PC scan');
select t_refused($$update public.tc_scans set made_by = 'pc' where song = 'b.mp3|5'$$, 'nor turn its own into one');
select t_refused($$insert into public.tc_scans (user_id, song, made_by, v, info, rec) values ('55555555-5555-5555-5555-555555555555', 'c|1', 'phone', 1, t_info(), t_rec())$$, 'nor send one in someone else''s name');
select t_refused($$insert into public.tc_scans (song, made_by, v, info, rec, updated_at) values ('c|1', 'phone', 1, t_info(), t_rec(), '2000-01-01')$$, 'nor say when it was sent');
select t_refused($$insert into public.tc_scans (song, made_by, v, info, rec, fp) values ('c|1', 'phone', 1, t_info(), t_rec(), 'AQAD')$$, 'nor send a fingerprint');
select t_refused($$delete from public.tc_scans$$, 'nor delete');

create temp table bad (why text, i jsonb, r jsonb);
insert into bad values
  ('BPM 900', t_info('{"bpm":900}'), t_rec('{"bpm":900}')), ('BPM as a word', t_info('{"bpm":"fast"}'), t_rec()), ('no BPM', t_info() - 'bpm', t_rec()),
  ('two different BPMs', t_info('{"bpm":128}'), t_rec()), ('an hour long', t_info('{"duration":3600}'), t_rec('{"duration":3600}')),
  ('a bar count that does not fit', t_info(), t_rec('{"n_bars":90}')), ('a key that does not exist', t_info('{"cam":"14C"}'), t_rec()),
  ('missing bars', t_info(), t_rec('{"bar_bass":[0.1]}')), ('no bars at all', t_info(), t_rec() - 'bar_energy'), ('no sections', t_info(), t_rec('{"sections":[]}')),
  ('sections as an object', t_info(), t_rec('{"sections":{}}')), ('sections that overlap', t_info(), jsonb_set(t_rec(), '{sections,1,start_s}', '0')),
  ('a section past the end', t_info(), jsonb_set(t_rec(), '{sections,1,start_s}', '500')), ('sections that don''t add up', t_info(), jsonb_set(t_rec(), '{sections,1,bars}', '4')),
  ('a wild sound value', t_info(), jsonb_set(t_rec(), '{sections,0,chroma,3}', '77')), ('an empty sound value', t_info(), jsonb_set(t_rec(), '{sections,0,mfcc,3}', 'null')),
  ('no scan and no error', t_info(), null), ('an error with a scan', '{"error":"x"}', t_rec()), ('a huge scan', t_info(), t_rec(jsonb_build_object('x', repeat('x', 200001)))),
  ('a huge title', t_info(jsonb_build_object('title', repeat('x', 5000))), t_rec()), ('a list', '[]', t_rec());
select t_ok(public.tc_scan_ok(t_info(), t_rec()), 'a possible scan is accepted');
select t_ok(not public.tc_scan_ok(i, r), 'refused from a phone: ' || why) from bad;
select t_ok(t_code($$insert into public.tc_scans (song, made_by, v, info, rec) values ('c|1', 'phone', 1, t_info('{"bpm":900}'), t_rec())$$) = '23514', 'the table itself refuses an impossible scan');
select t_ok(t_code($$update public.tc_scans set info = t_info('{"bpm":900}') where made_by = 'phone' and song = 'a.flac|9'$$) = '23514', 'also as a change');
select t_ok(t_code($$insert into public.tc_scans (song, made_by, v, info, rec) values ('no size', 'phone', 1, t_info(), t_rec())$$) = '23514', 'a song without a size is refused');

:as_rita
select t_ok(t_count('select * from public.tc_scans') = 0, 'someone with Research access sees no scans');
select t_refused($$insert into public.tc_scans (song, made_by, v, info, rec) values ('c|1', 'phone', 1, t_info(), t_rec())$$, 'and cannot send one yet');
:as_anon
select t_refused($$select * from public.tc_scans$$, 'someone not signed in cannot read them');
select t_refused($$insert into public.tc_scans (song, made_by, v, info, rec) values ('c|1', 'phone', 1, t_info(), t_rec())$$, 'nor send one');
:as_pc
delete from public.tc_scans where user_id = '11111111-1111-1111-1111-111111111111' and made_by = 'phone';
select t_ok(t_count('select * from public.tc_scans') = 3, 'everything one account''s phones sent can be taken out; the PC''s scans stay');
reset role;
drop function t_info, t_rec;
drop table bad;
