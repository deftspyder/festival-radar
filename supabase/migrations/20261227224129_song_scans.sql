-- One place for every song scan (Bill, 27 Dec 2026: "There should be one unified place where all songs scans are sent").
-- Applied live 27 Dec 2026. Contract: docs/contracts/song-scans.md in the tower-control repo.
--
-- One new table, nothing else changes. tc_scans holds one row per account, song and maker of the scan:
--   made_by 'pc'     sent by the account's PC (secret key). Trusted.
--   made_by 'phone'  sent by the account's phone. The database checks it here, whatever the app says: a phone can only add or
--                    replace its own account's phone rows, never a PC row, and only values a real scan can give.
-- Every row belongs to one account and only that account reads it, so bad data can only ever reach whoever sent it.
-- Everything an account's phones sent goes away with: delete from public.tc_scans where user_id = '<id>' and made_by = 'phone';
-- For now only the owner's account can use it, as the rest of the phone app (is_admin()).
begin;
-- Whether a phone's scan can be a real one: right types, possible values, and numbers that agree with each other.
create function public.tc_scan_ok(info jsonb, rec jsonb) returns boolean language plpgsql immutable set search_path to '' as $$
declare bpm numeric; dur numeric; n int; total int := 0; last numeric := -10; s jsonb; k text;
begin
  if jsonb_typeof(info) is distinct from 'object' or octet_length(info::text) > 4096 then return false; end if;
  if info->>'error' is not null then return rec is null; end if;          -- a file that can't be scanned: says why, holds no scan
  if jsonb_typeof(rec) is distinct from 'object' or octet_length(rec::text) > 200000 then return false; end if;
  if jsonb_typeof(info->'bpm') is distinct from 'number' or jsonb_typeof(info->'duration') is distinct from 'number'
    or jsonb_typeof(rec->'sections') is distinct from 'array' then return false; end if;
  bpm := (info->>'bpm')::numeric; dur := (info->>'duration')::numeric; n := (rec->>'n_bars')::int;
  if (bpm between 30 and 300 and dur between 59 and 1201 and abs((rec->>'bpm')::numeric - bpm) <= 0.02
      and abs((rec->>'duration')::numeric - dur) <= 0.1 and abs(n - dur * bpm / 240) <= 3
      and (info->>'cam' is null or info->>'cam' ~ '^([1-9]|1[0-2])[AB]$')
      and jsonb_array_length(rec->'sections') between 1 and 300) is not true then return false; end if;
  foreach k in array array['bar_energy', 'bar_vocal', 'bar_bass', 'novelty'] loop
    if (jsonb_array_length(rec->k) = n) is not true
      or exists (select 1 from jsonb_array_elements_text(rec->k) v where (v::numeric between -200 and 200) is not true) then return false; end if;
  end loop;
  for s in select * from jsonb_array_elements(rec->'sections') loop
    if ((s->>'start_s')::numeric > last and (s->>'start_s')::numeric < dur and (s->>'bars')::int > 0
        and jsonb_array_length(s->'chroma') = 12 and jsonb_array_length(s->'mfcc') = 20) is not true
      or exists (select 1 from jsonb_array_elements_text(s->'chroma') v where (v::numeric between 0 and 1.01) is not true)
      or exists (select 1 from jsonb_array_elements_text(s->'mfcc') v where (v::numeric between -5000 and 5000) is not true) then return false; end if;
    last := (s->>'start_s')::numeric; total := total + (s->>'bars')::int;
  end loop;
  return total = n;
exception when others then return false;                                  -- a word where a number belongs
end $$;

create table public.tc_scans (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  song text not null check (char_length(song) between 3 and 400 and song ~ '\|[0-9]+$'),       -- "<file name in small letters>|<size in bytes>"
  made_by text not null check (made_by in ('pc', 'phone')),
  v integer not null check (v between 1 and 1000),                        -- which version of that maker's scan
  info jsonb not null,                                                    -- everything else known: title, isrc, label, bpm, duration... or error
  rec jsonb,                                                              -- the full scan; null with an error
  fp text check (char_length(fp) <= 100000 and fp ~ '^[A-Za-z0-9_-]+$'),  -- the audio fingerprint of the whole song (Chromaprint); only the PC sends it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, song, made_by),
  constraint tc_scans_possible check (made_by = 'pc' or public.tc_scan_ok(info, rec))
);
create index tc_scans_changed on public.tc_scans (user_id, updated_at);
create function public.tc_scans_stamp() returns trigger language plpgsql set search_path to '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and new.made_by = 'phone'
    and (select count(*) from public.tc_scans s where s.user_id = new.user_id and s.made_by = 'phone') >= 50000 then
    raise exception 'too many scans' using errcode = '23514'; end if;
  return new;
end $$;
create trigger tc_scans_stamp before insert or update on public.tc_scans for each row execute function public.tc_scans_stamp();
revoke all on function public.tc_scans_stamp() from public, anon, authenticated;
revoke all on function public.tc_scan_ok(jsonb, jsonb) from public, anon;
grant execute on function public.tc_scan_ok(jsonb, jsonb) to authenticated, service_role;

alter table public.tc_scans enable row level security;
revoke all on public.tc_scans from anon, authenticated;
grant select on public.tc_scans to authenticated;
grant insert (song, made_by, v, info, rec), update (song, made_by, v, info, rec) on public.tc_scans to authenticated;
grant all on public.tc_scans to service_role;
create policy tc_scans_read on public.tc_scans for select to authenticated using ((select public.is_admin()) and user_id = (select auth.uid()));
create policy tc_scans_add on public.tc_scans for insert to authenticated
  with check ((select public.is_admin()) and user_id = (select auth.uid()) and made_by = 'phone');
create policy tc_scans_again on public.tc_scans for update to authenticated
  using ((select public.is_admin()) and user_id = (select auth.uid()) and made_by = 'phone')
  with check ((select public.is_admin()) and user_id = (select auth.uid()) and made_by = 'phone');
commit;
