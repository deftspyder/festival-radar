-- Phone sets tests: after supabase/migrations/20261224180000_phone_sets.sql. Uses the helpers and people of
-- research_approval_before.sql: Bill (admin), Rita (Research access), Olly (not invited).
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_pc 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); end $$; set role service_role;'
\set as_anon 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{}'', false); end $$; set role anon;'
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
\set as_olly 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"44444444-4444-4444-4444-444444444444"}'', false); end $$; set role authenticated;'
\set as_rita 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"55555555-5555-5555-5555-555555555555"}'', false); end $$; set role authenticated;'

select t_ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.tc_sets'::regclass, 'public.tc_set_edits'::regclass)), 'row security is on for both tables');
:as_pc
insert into public.tc_sets (id, value) values ('set_0123456789ab', '{"v":1,"name":"Friday"}'), ('_shared', '{"v":1}');
insert into public.tc_sets (id, value) values ('_shared', '{"v":1,"at":2}') on conflict (id) do update set value = excluded.value;
select t_ok((select value->>'at' = '2' from public.tc_sets where id = '_shared'), 'the PC can publish a set and publish it again');

:as_bill
select t_ok(t_count('select * from public.tc_sets') = 2, 'the owner''s phone reads the sets');
select t_refused($$insert into public.tc_sets (id) values ('set_ffffffffffff')$$, 'a phone cannot write a set, not even the owner''s');
select t_refused($$update public.tc_sets set value = '{}'$$, 'nor change one');
select t_refused($$delete from public.tc_sets$$, 'nor remove one');
insert into public.tc_set_edits (client_id, set_id, kind, payload)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'set_0123456789ab', 'edit', '{"ops":[{"op":"rename","name":"Saturday"}]}');
select t_ok((select user_id = auth.uid() and synced_at is null and result is null from public.tc_set_edits), 'the owner''s phone can add an edit, and reads it back');
select t_ok(t_code($$insert into public.tc_set_edits (client_id, set_id, kind) values ('aaaaaaaa-0000-0000-0000-000000000001', 'set_0123456789ab', 'undo')$$) = '23505', 'an edit sent twice is refused as already there');
select t_ok(t_code($$insert into public.tc_set_edits (client_id, set_id, kind) values (gen_random_uuid(), 's', 'dance')$$) = '23514', 'an unknown kind is refused');
select t_ok(t_code($$insert into public.tc_set_edits (client_id, set_id, kind, payload) values (gen_random_uuid(), 's', 'edit', '[]')$$) = '23514', 'a payload that is not an object is refused');
select t_ok(t_code($$insert into public.tc_set_edits (client_id, set_id, kind, payload) select gen_random_uuid(), 's', 'edit', jsonb_build_object('x', string_agg(md5(i::text), '')) from generate_series(1, 2100) i$$) = '23514', 'a payload over 64 KB is refused');
select t_refused($$insert into public.tc_set_edits (client_id, set_id, kind, synced_at) values (gen_random_uuid(), 's', 'undo', now())$$, 'a phone cannot add an edit that says it is handled');
select t_refused($$insert into public.tc_set_edits (client_id, set_id, kind, result) values (gen_random_uuid(), 's', 'undo', '{}')$$, 'nor one with an answer');
select t_refused($$insert into public.tc_set_edits (client_id, set_id, kind, user_id) values (gen_random_uuid(), 's', 'undo', '55555555-5555-5555-5555-555555555555')$$, 'nor one in someone else''s name');
select t_refused($$update public.tc_set_edits set payload = '{}'$$, 'a phone cannot change an edit');
select t_refused($$delete from public.tc_set_edits$$, 'nor remove one');

:as_rita
select t_ok(t_count('select * from public.tc_sets') = 0, 'someone with Research access sees no sets');
select t_ok(t_count('select * from public.tc_set_edits') = 0, 'and no edits');
select t_refused($$insert into public.tc_set_edits (client_id, set_id, kind) values (gen_random_uuid(), 's', 'undo')$$, 'and cannot add one');
:as_olly
select t_ok(t_count('select * from public.tc_sets') + t_count('select * from public.tc_set_edits') = 0, 'someone not invited sees nothing');
select t_refused($$insert into public.tc_set_edits (client_id, set_id, kind) values (gen_random_uuid(), 's', 'undo')$$, 'and cannot add an edit');
:as_anon
select t_refused($$select * from public.tc_sets$$, 'someone not signed in cannot read the sets');
select t_refused($$select * from public.tc_set_edits$$, 'nor the edits');
select t_refused($$insert into public.tc_set_edits (client_id, set_id, kind) values (gen_random_uuid(), 's', 'undo')$$, 'nor add one');

:as_pc
update public.tc_set_edits set synced_at = now(), result = '{"outcome":"applied","error":null}' where synced_at is null;
:as_bill
select t_ok((select result->>'outcome' = 'applied' from public.tc_set_edits), 'the PC marks an edit as handled, and the phone reads the answer');
:as_pc
delete from public.tc_sets where id = 'set_0123456789ab';
select t_ok(t_count('select * from public.tc_sets') = 1, 'the PC can take a set away');
reset role;
