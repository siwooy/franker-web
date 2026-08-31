#!/usr/bin/env bash
# Nightly: a compressed custom-format dump of the database plus the storage
# files, pushed to OCI Object Storage using the instance's own identity — there
# are no cloud credentials on this box.
set -euo pipefail

# A dump holds every password hash and every private message in the database.
# Without this it inherits the default umask and lands world-readable.
umask 077

ROOT=/srv/franker
DOCKER_DIR=$ROOT/app/docker
STAGE=$ROOT/backups
STAMP=$(date -u +%Y%m%dT%H%M%SZ)

# shellcheck disable=SC1091
. $ROOT/stack.env
BUCKET=${FRANKER_BACKUP_BUCKET:-franker-backups}
RETENTION=${FRANKER_BACKUP_RETENTION_DAYS:-30}

mkdir -p "$STAGE"
chmod 700 "$STAGE"
cd "$DOCKER_DIR"

dump=$STAGE/franker-db-$STAMP.dump
files=$STAGE/franker-files-$STAMP.tar.gz

echo "dumping database"
docker compose exec -T db pg_dump -U postgres -d postgres -Fc --no-owner > "$dump"

echo "archiving storage objects"
tar -C "$DOCKER_DIR/volumes" -czf "$files" storage 2>/dev/null || {
  echo "  (no storage volume yet)"
  rm -f "$files"
}

NS=$(oci os ns get --auth instance_principal --raw-output --query data)

put() {
  local path=$1
  [ -f "$path" ] || return 0
  echo "uploading $(basename "$path")"
  oci os object put --auth instance_principal \
    --namespace "$NS" --bucket-name "$BUCKET" \
    --file "$path" --name "$(basename "$path")" --force >/dev/null
}

put "$dump"
put "$files"

echo "pruning local copies"
find "$STAGE" -type f -mtime +2 -delete

echo "pruning remote copies older than $RETENTION days"
cutoff=$(date -u -d "-$RETENTION days" +%Y-%m-%dT%H:%M:%SZ)
oci os object list --auth instance_principal --namespace "$NS" --bucket-name "$BUCKET" \
  --fields name,timeCreated --all --raw-output \
  --query "data[?\"time-created\" < '$cutoff'].name | join('\n', @)" 2>/dev/null \
  | while read -r name; do
      [ -n "$name" ] || continue
      echo "  deleting $name"
      oci os object delete --auth instance_principal --namespace "$NS" \
        --bucket-name "$BUCKET" --object-name "$name" --force >/dev/null
    done

echo "backup $STAMP complete"
