-- The parts of Supabase Storage that the song parts migration relies on, for the local tests. tc-previews and its read
-- policy are written from the description in Tower Control's docs/next.md (private, read by people with Research
-- access), not copied from the live project.
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text not null unique, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, unique (bucket_id, name));
alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
insert into storage.buckets (id, name, public) values ('tc-previews', 'tc-previews', false);
create policy tc_previews_read on storage.objects for select to authenticated using (bucket_id = 'tc-previews' and (select public.tc_allowed()));
insert into storage.objects (bucket_id, name) values ('tc-previews', 'p/1-2-3-4-1.mp3');
