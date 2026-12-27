#!/usr/bin/env bash
# Runs all database tests on a PostgreSQL server that exists only for this run. Never touches the live Supabase project.
# Needs PostgreSQL's own programs (Debian/Ubuntu: postgresql). With PGHOST set, that server is used instead.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
if [ -z "${PGHOST:-}" ]; then
  bin="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"; bin="${bin:-$(dirname "$(command -v initdb)")}"
  dir="$(mktemp -d)"; as=()
  if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; as=(runuser -u postgres --); fi      # PostgreSQL refuses to run as root
  trap '"${as[@]}" "$bin/pg_ctl" -D "$dir/data" -m fast stop >/dev/null || true; rm -rf "$dir"' EXIT
  cd "$dir"
  "${as[@]}" "$bin/initdb" -D "$dir/data" -U postgres -A trust >/dev/null
  "${as[@]}" "$bin/pg_ctl" -D "$dir/data" -w -l "$dir/log" -o "-k $dir -c listen_addresses= -c fsync=off" start >/dev/null
  export PGHOST="$dir" PGUSER=postgres
fi
bash "$here/run_arrivals_tests.sh"
bash "$here/run_research_tests.sh"
