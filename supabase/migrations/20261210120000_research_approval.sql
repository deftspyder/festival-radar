-- Tower Control Research: loss-free ratings and the stale-approval check (v2 phone approval, 10 Dec 2026).
-- NOT APPLIED YET. Go-live order, each step with Bill's OK: 1 apply this (rollback saved in
-- supabase/rollbacks/rollback_research_approval.sql), 2 merge the Festival Radar PR, 3 update the PC.
-- When it is applied, rename this file so its version equals the applied version.
--
-- Two columns on public.tc_ratings, nothing else:
--   client_id  the id the phone gives a rating before it sends it. A rating is saved on the phone first and sent
--              until the database has it. unique (user_id, client_id) means a retry of a rating that already
--              arrived is refused (23505), which the page reads as "already sent": one rating, one row.
--   mix_fp     the version of the mix the phone played (tc_options.data.fp, written by the PC). The PC applies
--              a rating only when the mix is still that version; otherwise it keeps the row and flags it
--              (result.outcome = 'stale').
-- Rows from before have null in both and stay as they are. Two rows with a null client_id never clash, so the
-- Research page from before this update (it sends neither column) keeps working after this is applied.
-- No policy or grant changes: tc_ratings_add still lets a member add only their own unsynced rows, nobody but
-- the PC (secret key) can change a row, and the table grants cover the new columns.
-- The approval queue needs no schema: the PC writes it as one more row of tc_meta (key 'approval').
alter table public.tc_ratings
  add column client_id uuid,
  add column mix_fp text,
  add constraint tc_ratings_client_key unique (user_id, client_id),
  add constraint tc_ratings_mix_fp_check check (char_length(mix_fp) <= 64);
