#!/usr/bin/env bash
# Applies infra/migrations/*.sql in filename order, once each, inside a
# transaction. Re-running is a no-op.
set -euo pipefail

ROOT=/srv/franker
REPO=$(cd "$(dirname "$0")/../.." && pwd)
DOCKER_DIR=$ROOT/app/docker
MIGRATIONS=$REPO/infra/migrations

cd "$DOCKER_DIR"

psql_run() {
  docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"
}

psql_run -q -c "
  create table if not exists public.schema_migrations (
    filename text primary key,
    applied_at timestamptz not null default now()
  );
"

applied=$(psql_run -At -c "select filename from public.schema_migrations" || true)

shopt -s nullglob
for file in "$MIGRATIONS"/*.sql; do
  name=$(basename "$file")
  if printf '%s\n' "$applied" | grep -qx "$name"; then
    echo "  = $name"
    continue
  fi
  echo "  + $name"
  # one transaction per file: a failure leaves the database untouched
  {
    echo "begin;"
    cat "$file"
    echo ""
    echo "insert into public.schema_migrations (filename) values ('$name');"
    echo "commit;"
  } | psql_run -q -f -
done

echo "schema up to date"
