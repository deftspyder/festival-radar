-- Arrivals: the Reviewed music list (Bill, 26 Dec 2026). Two nullable columns; nothing that exists changes.
--   * ar_reviews.sent: where the member sent each saved song, and when: {"mornye": time, "csv": time, "text": time}.
--     Written by the member's own phone; the existing RLS (user_id = auth.uid()) covers it. The linked PC reads
--     "mornye" as "send this one now". Changing only this column writes nothing to ar_review_log.
--   * ar_pc.used: which of the owner's saved songs are in their sets, and each song's energy. Written only by the
--     linked PC (secret key): the column grants on ar_pc don't include it. RLS keeps the row the owner's own.
-- Apply this BEFORE the pages that read these columns go live.
-- Rollback (after rolling the pages back): alter table public.ar_reviews drop column sent;
--                                          alter table public.ar_pc drop column used;
alter table public.ar_reviews
  add column sent jsonb check (sent is null or (jsonb_typeof(sent) = 'object' and pg_column_size(sent) <= 512));
alter table public.ar_pc
  add column used jsonb check (used is null or jsonb_typeof(used) = 'object');
