-- Arrivals: near-instant sync between the owner's phone and their Tower Control PC (Bill, 8 Dec 2026).
-- Adds the member's own pick tables to Supabase Realtime, so a Want on the phone reaches the linked PC within seconds
-- (the PC listens for new ar_review_log rows of that one account, with the secret key) and the PC's Wanted progress
-- (ar_reviews.pc_status) shows on the phone as it happens. No new tables, columns or policies: Realtime checks the
-- existing row level security for every signed-in listener, so a member only ever hears about their own rows.
-- Both sides keep a few-second check as a fallback, so nothing breaks if this is rolled back.
-- Rollback: alter publication supabase_realtime drop table public.ar_review_log, public.ar_reviews;
alter publication supabase_realtime add table public.ar_review_log, public.ar_reviews;
