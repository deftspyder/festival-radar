-- Rollback of supabase/migrations/20261223054858_research_song_parts.sql (parts of songs for the live player).
-- Nobody can read the parts after this. The Research page and the PC need no change: without the bucket the page plays
-- songs from the phone's own music folder or the previews, and the PC stops cutting parts.
-- Supabase does not let SQL delete stored files. Empty the bucket first (dashboard, Storage, tc-parts, Empty bucket);
-- with files still in it the bucket stays, private and unreadable, and this can be run again later.
drop policy if exists tc_parts_read on storage.objects;
delete from storage.buckets b where b.id = 'tc-parts' and not exists (select 1 from storage.objects o where o.bucket_id = b.id);
