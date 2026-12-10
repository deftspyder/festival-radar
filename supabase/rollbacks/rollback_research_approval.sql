-- Rollback of supabase/migrations/20261210210918_research_approval.sql (Tower Control Research phone approval).
-- Drops the two columns it added to public.tc_ratings (their constraints go with them). No rating is removed:
-- every row keeps its rating, note, result and the rest. What is lost is only which phone-made id and which mix
-- version each rating carried.
-- Before running it, take the Research page back to the version before the update (or leave it: the page falls
-- back to sending ratings without the two columns when they are missing), and the PC needs no change.
alter table public.tc_ratings
  drop constraint if exists tc_ratings_client_key,
  drop constraint if exists tc_ratings_mix_fp_check,
  drop column if exists client_id,
  drop column if exists mix_fp;
