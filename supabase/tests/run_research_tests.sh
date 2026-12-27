#!/usr/bin/env bash
# Runs the Research migrations (phone approval, song parts, phone sets, song scans), their tests and their rollbacks on a throwaway local PostgreSQL database.
# Never touches the live Supabase project. Needs psql and a local server you can create databases on.
#   supabase/tests/run_research_tests.sh            (uses PGHOST/PGUSER etc. if set)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
db="tc_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT
run() { psql -X -q -t -o /dev/null -v ON_ERROR_STOP=1 -d "$db" -f "$1" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'; }
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/stub_supabase.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/stub_tc_research.sql"
run "$here/research_approval_before.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261210210918_research_approval.sql"
# applying it a second time is refused as a whole (one statement), and changes nothing
cols() { psql -X -q -t -A -d "$db" -c "select string_agg(column_name || ':' || data_type, ',' order by ordinal_position) from information_schema.columns where table_schema = 'public' and table_name = 'tc_ratings'; select string_agg(conname, ',' order by conname) from pg_constraint where conrelid = 'public.tc_ratings'::regclass"; }
before_twice="$(cols)"
if psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261210210918_research_approval.sql" >/dev/null 2>&1; then
  echo "FAILED: the migration applied a second time"; exit 1; fi
[ "$(cols)" = "$before_twice" ] || { echo "FAILED: a refused second apply changed the table"; exit 1; }
echo "  ok  applying the migration a second time is refused and changes nothing"
run "$here/research_approval_test.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../rollbacks/rollback_research_approval.sql"
run "$here/research_approval_rollback_test.sql"
# the rollback run twice is harmless (if exists)
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../rollbacks/rollback_research_approval.sql"
echo "  ok  the rollback run a second time is harmless"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261210210918_research_approval.sql"
echo "  ok  the migration applies again after the rollback"
run "$here/research_approval_reapply_test.sql"
# parts of songs for the live player
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/stub_storage.sql"
parts() { psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../$1"; }
parts migrations/20261223054858_research_song_parts.sql
run "$here/research_song_parts_test.sql"
rolled() { psql -X -q -t -o /dev/null -v ON_ERROR_STOP=1 -v state="$1" -d "$db" -f "$here/research_song_parts_rollback_test.sql" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'; }
parts rollbacks/rollback_research_song_parts.sql
rolled kept
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -c "delete from storage.objects where bucket_id = 'tc-parts'"
parts rollbacks/rollback_research_song_parts.sql
rolled gone
parts migrations/20261223054858_research_song_parts.sql
run "$here/research_song_parts_test.sql"
echo "  ok  the song parts migration applies again after the rollback"
# sets on the phone
sets_up=migrations/20261224180851_phone_sets.sql
parts "$sets_up"
if parts "$sets_up" >/dev/null 2>&1; then echo "FAILED: the phone sets migration applied a second time"; exit 1; fi
run "$here/phone_sets_test.sql"
parts rollbacks/rollback_phone_sets.sql
run "$here/phone_sets_rollback_test.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -c "set client_min_messages = warning" -f "$here/../rollbacks/rollback_phone_sets.sql"
parts "$sets_up"
run "$here/phone_sets_test.sql"
echo "  ok  the phone sets migration applies again after the rollback, which can be run twice"
# song scans in one place
scans_up=migrations/20261227224129_song_scans.sql
parts "$scans_up"
if parts "$scans_up" >/dev/null 2>&1; then echo "FAILED: the song scans migration applied a second time"; exit 1; fi
run "$here/song_scans_test.sql"
parts rollbacks/rollback_song_scans.sql
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -c "set client_min_messages = warning" -f "$here/../rollbacks/rollback_song_scans.sql"
parts "$scans_up"
run "$here/song_scans_test.sql"
echo "  ok  the song scans migration applies again after the rollback, which can be run twice"
echo "All Research database tests passed."
