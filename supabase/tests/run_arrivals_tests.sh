#!/usr/bin/env bash
# Runs the Arrivals beta migration and its access tests on a throwaway local PostgreSQL database.
# Never touches the live Supabase project. Needs psql and a local server you can create databases on.
#   supabase/tests/run_arrivals_tests.sh            (uses PGHOST/PGUSER etc. if set)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
db="ar_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/stub_supabase.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261205234616_arrivals_beta.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261206224614_arrivals_live_testing.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261207000000_arrivals_acquired.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261208071542_arrivals_pc_status.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261208163444_arrivals_realtime.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261209023633_arrivals_pc_controls.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261209025041_arrivals_off_chart.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261209051009_arrivals_pc_owned.sql"
psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../migrations/20261227050000_arrivals_reviewed.sql"
psql -X -q -t -o /dev/null -v ON_ERROR_STOP=1 -d "$db" -f "$here/arrivals_beta_test.sql" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'
