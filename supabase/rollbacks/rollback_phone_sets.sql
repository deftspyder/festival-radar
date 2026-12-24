-- Rollback of supabase/migrations/20261224180000_phone_sets.sql (sets on the phone).
-- Removes both tables with everything in them. No set is lost: the sets are files on the PC, and tc_sets only holds
-- copies. Edits made on a phone that the PC has not handled yet (synced_at is null) are lost, so look first:
--   select count(*) from public.tc_set_edits where synced_at is null;
-- The PC needs no change: without the tables it skips this part of the sync. Harmless to run twice.
drop table if exists public.tc_set_edits;
drop table if exists public.tc_sets;
