-- Arrivals: the owner's linked PC tells their own phone which chart tracks they already own (Bill, 9 Dec 2026:
-- "Yes, my account only"), so the phone skips them in To review like the PC does (owned by exact ISRC or Beatport ID).
-- One more column on the PC's half of the owner's own ar_pc row: Beatport track IDs only, no file names or folders.
-- Written only by the PC (secret key); members can't write it (column grants as before). RLS: each member sees only
-- their own row, so no one else ever sees what Bill owns.
-- Rollback: alter table public.ar_pc drop column if exists owned;
alter table public.ar_pc add column owned bigint[];
