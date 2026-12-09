-- Arrivals: a track stays up for review until it is rated, even after it drops off the chart (Bill, 9 Dec 2026).
-- The PC keeps such tracks in ar_entries with no position (movement 'OFF'), so the phone's To review and counts match
-- the PC's. Only the not-null rule changes; the 1-200 check still applies to every position that is set.
-- Rollback: delete from public.ar_entries where position is null;
--           alter table public.ar_entries alter column position set not null;
alter table public.ar_entries alter column position drop not null;
