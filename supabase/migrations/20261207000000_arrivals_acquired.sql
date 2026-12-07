-- Arrivals: a member can mark a Wanted track as acquired (bought / got it) on the web, without a Tower Control PC.
-- One nullable column on the member's own pick row; the existing RLS (user_id = auth.uid()) already covers it.
-- Null = still wanted. A PC linked to the account skips acquired Wants when it syncs picks.
alter table public.ar_reviews add column acquired_at timestamptz;
