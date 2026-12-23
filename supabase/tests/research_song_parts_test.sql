-- Song parts tests: after supabase/migrations/20261223120000_research_song_parts.sql. Uses the helpers and people of
-- research_approval_before.sql: Bill (admin), Rita (Research access), Olly (not invited).
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_pc 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); end $$; set role service_role;'
\set as_anon 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{}'', false); end $$; set role anon;'
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
\set as_olly 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"44444444-4444-4444-4444-444444444444"}'', false); end $$; set role authenticated;'
\set as_rita 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"55555555-5555-5555-5555-555555555555"}'', false); end $$; set role authenticated;'

:as_pc
select t_ok((select public is false from storage.buckets where id = 'tc-parts'), 'the bucket for song parts is private');
insert into storage.objects (bucket_id, name) values ('tc-parts', '0123456789abcdef.mp3');
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-parts''') = 1, 'the PC can put a part there and see it');
:as_bill
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-parts''') = 1, 'the owner''s phone can read the parts');
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-previews''') = 1, 'and the previews, as before');
select t_refused($$insert into storage.objects (bucket_id, name) values ('tc-parts', 'x.mp3')$$, 'a phone cannot add a part, not even the owner''s');
select t_refused($$update storage.objects set name = 'x.mp3' where bucket_id = 'tc-parts'$$, 'a phone cannot change a part');
select t_refused($$delete from storage.objects where bucket_id = 'tc-parts'$$, 'a phone cannot remove a part');
:as_rita
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-parts''') = 0, 'someone else with Research access sees no parts');
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-previews''') = 1, 'and keeps the previews');
select t_refused($$insert into storage.objects (bucket_id, name) values ('tc-parts', 'x.mp3')$$, 'and cannot add a part');
:as_olly
select t_ok(t_count('select * from storage.objects') = 0, 'someone without Research access sees nothing');
:as_anon
select t_ok(t_count('select * from storage.objects') = 0, 'nor does anyone who is not signed in');
reset role;
