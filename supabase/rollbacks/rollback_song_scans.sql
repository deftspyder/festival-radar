-- Rollback of the song scans migration (tc_scans). Removes the table with every scan in it. The PC's own scans are files on the PC
-- and are sent again if the table comes back (delete tower/data/scans-sent.json there first); a phone keeps its own in its browser.
-- The PC and the phone need no change: without the table they skip this part. Harmless to run twice.
drop table if exists public.tc_scans;
drop function if exists public.tc_scans_stamp();
drop function if exists public.tc_scan_ok(jsonb, jsonb);
