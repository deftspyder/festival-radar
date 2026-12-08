-- Arrivals: the owner's Tower Control PC shows its own Wanted progress on the phone (Bill, 8 Dec 2026).
-- Two nullable columns on the member's own pick row, written only by the linked PC (with the secret key). Null = no
-- word from a PC. pc_status is a short key ("waiting", "downloading", "completed", "failed", ...); the label is
-- chosen in arrivals/data.js. No error text, file names or folders are ever sent. Existing RLS covers the columns.
-- Changing only these columns writes nothing to ar_review_log (ar_log_review logs verdict or chart changes only).
alter table public.ar_reviews
  add column pc_status text check (pc_status is null or pc_status ~ '^[a-z]{1,20}$'),
  add column pc_status_at timestamptz;
