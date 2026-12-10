#!/usr/bin/env bash
# Runs the Research phone approval migration, its tests and its rollback on a throwaway local PostgreSQL database.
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
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261210120000_research_approval.sql"
run "$here/research_approval_test.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../rollbacks/rollback_research_approval.sql"
run "$here/research_approval_rollback_test.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261210120000_research_approval.sql"
echo "  ok  the migration applies again after the rollback"
echo "All Research phone approval database tests passed."
