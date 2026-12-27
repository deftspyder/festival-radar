-- Undoes the Reviewed music columns. First roll the pages back (merge a revert of the Reviewed music PR): Arrivals and
-- Audition read ar_reviews.sent and don't load without it. Loses only where songs were sent and the set tags.
alter table public.ar_reviews drop column if exists sent;
alter table public.ar_pc drop column if exists used;
