#!/usr/bin/env bash
# Run from your laptop, in infra/. Pushes the stack files, the scripts and the
# migrations to the box and re-runs bootstrap. Safe to run as often as you like.
#
#   ./scripts/deploy.sh                 # host from `terraform output public_ip`
#   ./scripts/deploy.sh 203.0.113.10    # or name it
set -euo pipefail

cd "$(dirname "$0")/.."

HOST=${1:-}
if [ -z "$HOST" ]; then
  HOST=$(terraform -chdir=terraform output -raw public_ip 2>/dev/null || true)
fi
[ -n "$HOST" ] || { echo "no host: pass one, or run terraform apply first" >&2; exit 2; }

USER=${FRANKER_SSH_USER:-ubuntu}
TARGET=$USER@$HOST

echo "waiting for cloud-init on $TARGET"
until ssh -o ConnectTimeout=5 -o StrictHostKeyChecking=accept-new "$TARGET" \
  'test -f /srv/franker/.cloud-init-done' 2>/dev/null; do
  printf '.'
  sleep 10
done
echo

echo "pushing stack, scripts and migrations"
rsync -az --delete stack/ "$TARGET:/srv/franker/stack/"
rsync -az --delete scripts/ "$TARGET:/srv/franker/scripts/"
rsync -az --delete migrations/ "$TARGET:/srv/franker/migrations/"
ssh "$TARGET" 'chmod +x /srv/franker/scripts/*.sh'

echo "running bootstrap"
ssh -t "$TARGET" 'sudo /srv/franker/scripts/bootstrap.sh'
