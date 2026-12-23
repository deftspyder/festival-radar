-- Song parts tests, after supabase/rollbacks/rollback_research_song_parts.sql. :state is "kept" (files were still in the
-- bucket) or "gone" (it was emptied first).
\set ON_ERROR_STOP 1
\set QUIET 1
\set as_bill 'reset role; do $$ begin perform set_config(''request.jwt.claims'', ''{"sub":"11111111-1111-1111-1111-111111111111"}'', false); end $$; set role authenticated;'
select t_ok((select count(*) from storage.buckets where id = 'tc-parts') = (case when :'state' = 'kept' then 1 else 0 end), 'rollback: the bucket is ' || :'state');
select t_ok(t_count($$select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'$$) = 1, 'rollback: only the policy from before is left');
:as_bill
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-parts''') = 0, 'rollback: nobody can read parts any more');
select t_ok(t_count('select * from storage.objects where bucket_id = ''tc-previews''') = 1, 'rollback: the previews are as before');
reset role;
