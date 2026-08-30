#!/usr/bin/env bash
# Restore a dump taken by backup.sh. This replaces the current database.
#
#   restore.sh franker-db-20260901T030000Z.dump          # pull from the bucket
#   restore.sh /path/to/local.dump                       # or use a local file
set -euo pipefail

ROOT=/srv/franker
DOCKER_DIR=$ROOT/app/docker
STAGE=$ROOT/backups

# shellcheck disable=SC1091
. $ROOT/stack.env
BUCKET=${FRANKER_BACKUP_BUCKET:-franker-backups}

[ $# -ge 1 ] || { echo "usage: restore.sh <dump-name-or-path>" >&2; exit 2; }
source_arg=$1

if [ -f "$source_arg" ]; then
  dump=$source_arg
else
  mkdir -p "$STAGE"
  dump=$STAGE/$source_arg
  NS=$(oci os ns get --auth instance_principal --raw-output --query data)
  echo "fetching $source_arg"
  oci os object get --auth instance_principal --namespace "$NS" \
    --bucket-name "$BUCKET" --name "$source_arg" --file "$dump" >/dev/null
fi

cat <<EOF

About to restore $dump into the live database.
Everything currently in it — accounts, clubs, posts, files metadata — is replaced.

EOF
read -r -p "type the word restore to continue: " confirm
[ "$confirm" = "restore" ] || { echo "aborted"; exit 1; }

cd "$DOCKER_DIR"

echo "stopping everything that talks to postgres"
docker compose stop auth rest realtime storage meta studio kong

echo "restoring"
docker compose exec -T db pg_restore -U postgres -d postgres --clean --if-exists --no-owner < "$dump"

echo "starting back up"
docker compose start kong auth rest realtime storage meta studio

echo "restore complete — check: docker compose ps"
