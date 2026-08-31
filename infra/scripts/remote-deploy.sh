#!/usr/bin/env bash
# Convenience wrapper: deploy without ssh-ing in yourself. Run from your laptop,
# in infra/. Everything it does, it does by running deploy.sh on the box.
#
#   ./scripts/remote-deploy.sh              # host from deploy.env
#   ./scripts/remote-deploy.sh 203.0.113.10 # or name it
#   ./scripts/remote-deploy.sh --app-only   # flags pass straight through
set -euo pipefail

cd "$(dirname "$0")/.."

HOST=""
ARGS=()
for a in "$@"; do
  case $a in
    --*) ARGS+=("$a") ;;
    *)   HOST=$a ;;
  esac
done

if [ -z "$HOST" ] && [ -f deploy.env ]; then
  # shellcheck disable=SC1091
  . ./deploy.env
  HOST=${FRANKER_HOST:-}
fi
[ -n "$HOST" ] || { echo "no host: cp deploy.env.example deploy.env, or pass one" >&2; exit 2; }

USER=${FRANKER_SSH_USER:-ubuntu}
TARGET=$USER@$HOST

# shellcheck disable=SC1091
. ./config.env
for d in "$FRANKER_APP_DOMAIN" "$FRANKER_API_DOMAIN"; do
  if ! getent hosts "$d" >/dev/null 2>&1; then
    echo "! $d does not resolve yet — Let's Encrypt will fail until it does" >&2
  fi
done

echo "deploying on $TARGET"
ssh -t -o StrictHostKeyChecking=accept-new "$TARGET" \
  "sudo /srv/franker/repo/infra/scripts/deploy.sh --pull ${ARGS[*]:-}"
