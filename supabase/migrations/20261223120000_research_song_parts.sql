-- Tower Control Research: parts of songs for the live player (stage 2, 23 Dec 2026). NOT APPLIED YET.
--
-- One new private storage bucket, tc-parts, and one policy: only an admin (the owner) can read it. The PC puts short
-- stretches of his own songs there (tower/fr_sync.py, secret key), so his phone can mix live away from home. Nobody
-- else with Research access can list or open them: they keep the previews in tc-previews, which this does not touch.
-- No policy for adding, changing or removing: only the PC does that.
-- Before applying, check that no policy on storage.objects lets signed-in people read every bucket:
--   select policyname, cmd, roles, qual from pg_policies where schemaname = 'storage' and tablename = 'objects';
-- After applying, give this file the version Supabase recorded.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('tc-parts', 'tc-parts', false, 20971520, array['audio/mpeg']);
create policy tc_parts_read on storage.objects for select to authenticated
  using (bucket_id = 'tc-parts' and (select public.is_admin()));
