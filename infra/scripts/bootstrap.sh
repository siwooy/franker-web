#!/usr/bin/env bash
# Brings the supabase stack up to what infra/config.env asks for. Called by
# deploy.sh; you can also run it on its own to restart the stack without
# rebuilding the web app.
#
# Safe to re-run: the secrets and the database are created once and never
# touched again.
set -euo pipefail

ROOT=/srv/franker
REPO=$(cd "$(dirname "$0")/../.." && pwd)
STACK=$REPO/infra/stack
APP=$ROOT/app
DOCKER_DIR=$APP/docker
ENV_FILE=$DOCKER_DIR/.env

log() { printf '\n== %s\n' "$*"; }

[ "$(id -u)" = 0 ] || { echo "run me as root (sudo)" >&2; exit 1; }
[ -f $ROOT/stack.env ] || { echo "missing $ROOT/stack.env — run infra/scripts/deploy.sh" >&2; exit 1; }
# shellcheck disable=SC1091
. $ROOT/stack.env

: "${FRANKER_API_DOMAIN:?}" "${FRANKER_APP_DOMAIN:?}" "${FRANKER_ACME_EMAIL:?}"
SUPABASE_REF=${FRANKER_SUPABASE_REF:-master}
KEEP_ANALYTICS=${FRANKER_ANALYTICS:-false}

command -v docker >/dev/null || { echo "docker missing — run infra/scripts/prepare.sh" >&2; exit 1; }

# patch-compose.py needs a yaml module; the package name differs by distro.
python3 -c 'import yaml' 2>/dev/null || {
  if command -v apt-get >/dev/null 2>&1; then apt-get update -qq && apt-get install -y -qq python3-yaml
  else dnf install -y -q python3-pyyaml; fi
}

# ---- upstream stack --------------------------------------------------------

log "fetching supabase ($SUPABASE_REF)"
mkdir -p $APP
if [ ! -d $APP/.git ]; then
  git clone --filter=blob:none --no-checkout https://github.com/supabase/supabase.git $APP
  git -C $APP sparse-checkout init --cone
  git -C $APP sparse-checkout set docker
fi
git config --global --add safe.directory $APP
git -C $APP fetch --depth 1 origin "$SUPABASE_REF"
git -C $APP checkout --force FETCH_HEAD
RESOLVED=$(git -C $APP rev-parse HEAD)
echo "$RESOLVED" > $ROOT/PINNED_REF
log "supabase at $RESOLVED  (copy into FRANKER_SUPABASE_REF in infra/config.env)"

# ---- secrets, once ---------------------------------------------------------

if [ ! -f "$ENV_FILE" ]; then
  log "generating secrets"
  POSTGRES_PASSWORD=$(openssl rand -hex 24)
  JWT_SECRET=$(openssl rand -hex 32)
  SECRET_KEY_BASE=$(openssl rand -hex 32)
  VAULT_ENC_KEY=$(openssl rand -hex 16)   # realtime wants exactly 32 characters
  DASHBOARD_PASSWORD=$(openssl rand -hex 16)
  LOGFLARE_PUBLIC=$(openssl rand -hex 16)
  LOGFLARE_PRIVATE=$(openssl rand -hex 16)

  eval "$(python3 $STACK/gen-keys.py "$JWT_SECRET")"

  install -m 0600 /dev/null "$ENV_FILE"
  sed \
    -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$POSTGRES_PASSWORD|" \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=$JWT_SECRET|" \
    -e "s|^ANON_KEY=.*|ANON_KEY=$ANON_KEY|" \
    -e "s|^SERVICE_ROLE_KEY=.*|SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY|" \
    -e "s|^SECRET_KEY_BASE=.*|SECRET_KEY_BASE=$SECRET_KEY_BASE|" \
    -e "s|^VAULT_ENC_KEY=.*|VAULT_ENC_KEY=$VAULT_ENC_KEY|" \
    -e "s|^DASHBOARD_PASSWORD=.*|DASHBOARD_PASSWORD=$DASHBOARD_PASSWORD|" \
    -e "s|^LOGFLARE_PUBLIC_ACCESS_TOKEN=.*|LOGFLARE_PUBLIC_ACCESS_TOKEN=$LOGFLARE_PUBLIC|" \
    -e "s|^LOGFLARE_PRIVATE_ACCESS_TOKEN=.*|LOGFLARE_PRIVATE_ACCESS_TOKEN=$LOGFLARE_PRIVATE|" \
    -e "s|__API_DOMAIN__|$FRANKER_API_DOMAIN|g" \
    -e "s|__APP_DOMAIN__|$FRANKER_APP_DOMAIN|g" \
    -e "s|__ACME_EMAIL__|$FRANKER_ACME_EMAIL|g" \
    $STACK/env.template > "$ENV_FILE"
  chmod 0600 "$ENV_FILE"
else
  log "keeping the existing .env (secrets and database are already live)"
  # The domains are the one thing worth re-applying: they change, secrets don't.
  sed -i \
    -e "s|^SITE_URL=.*|SITE_URL=https://$FRANKER_APP_DOMAIN|" \
    -e "s|^API_EXTERNAL_URL=.*|API_EXTERNAL_URL=https://$FRANKER_API_DOMAIN|" \
    -e "s|^SUPABASE_PUBLIC_URL=.*|SUPABASE_PUBLIC_URL=https://$FRANKER_API_DOMAIN|" \
    "$ENV_FILE"
fi

# ---- harden the compose file ----------------------------------------------

log "binding published ports to loopback"
if [ "$KEEP_ANALYTICS" = "true" ]; then
  python3 $STACK/patch-compose.py $DOCKER_DIR/docker-compose.yml --keep-analytics
else
  python3 $STACK/patch-compose.py $DOCKER_DIR/docker-compose.yml
fi

# ---- tls ------------------------------------------------------------------

log "configuring caddy for $FRANKER_APP_DOMAIN and $FRANKER_API_DOMAIN"
mkdir -p $ROOT/www
sed -e "s|__APP_DOMAIN__|$FRANKER_APP_DOMAIN|g" \
    -e "s|__API_DOMAIN__|$FRANKER_API_DOMAIN|g" \
    -e "s|__ACME_EMAIL__|$FRANKER_ACME_EMAIL|g" \
  $STACK/Caddyfile > /etc/caddy/Caddyfile
mkdir -p /var/log/caddy && chown -R caddy:caddy /var/log/caddy
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy || systemctl restart caddy

# ---- up -------------------------------------------------------------------

log "starting the stack"
install -m 0644 $STACK/franker-supabase.service /etc/systemd/system/franker-supabase.service
systemctl daemon-reload
systemctl enable franker-supabase.service

cd $DOCKER_DIR
docker compose pull
docker compose up -d --remove-orphans

log "waiting for postgres"
for _ in $(seq 1 60); do
  if docker compose exec -T db pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 5
done
docker compose exec -T db pg_isready -U postgres

# ---- schema ---------------------------------------------------------------

$REPO/infra/scripts/migrate.sh

# ---- backups --------------------------------------------------------------

if [ "${FRANKER_BACKUPS_ENABLED:-false}" = "true" ]; then
  log "installing the nightly dump"
  install -m 0644 $STACK/franker-backup.service /etc/systemd/system/franker-backup.service
  install -m 0644 $STACK/franker-backup.timer /etc/systemd/system/franker-backup.timer
  systemctl daemon-reload
  systemctl enable --now franker-backup.timer
fi

log "stack up"
docker compose ps
