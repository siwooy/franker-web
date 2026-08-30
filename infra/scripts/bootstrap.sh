#!/usr/bin/env bash
# Runs on the box, as root, every time you deploy. Safe to re-run: secrets and
# the database are created once and never touched again.
set -euo pipefail

ROOT=/srv/franker
APP=$ROOT/app
DOCKER_DIR=$APP/docker
ENV_FILE=$DOCKER_DIR/.env

log() { printf '\n== %s\n' "$*"; }

[ -f $ROOT/stack.env ] || { echo "missing $ROOT/stack.env — did cloud-init finish?" >&2; exit 1; }
# shellcheck disable=SC1091
. $ROOT/stack.env

: "${FRANKER_DOMAIN:?}" "${FRANKER_ACME_EMAIL:?}"
SUPABASE_REF=${FRANKER_SUPABASE_REF:-master}
KEEP_ANALYTICS=${FRANKER_ANALYTICS:-false}

command -v docker >/dev/null || { echo "docker missing — cloud-init has not finished" >&2; exit 1; }
dpkg -s python3-yaml >/dev/null 2>&1 || { apt-get update -qq && apt-get install -y -qq python3-yaml; }

# ---- upstream stack --------------------------------------------------------

log "fetching supabase ($SUPABASE_REF)"
if [ ! -d $APP/.git ]; then
  git clone --filter=blob:none --no-checkout https://github.com/supabase/supabase.git $APP
  git -C $APP sparse-checkout init --cone
  git -C $APP sparse-checkout set docker
fi
git -C $APP fetch --depth 1 origin "$SUPABASE_REF"
git -C $APP checkout --force FETCH_HEAD
RESOLVED=$(git -C $APP rev-parse HEAD)
echo "$RESOLVED" > $ROOT/PINNED_REF
log "supabase at $RESOLVED  (copy this into terraform.tfvars as supabase_ref)"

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

  eval "$(python3 $ROOT/stack/gen-keys.py "$JWT_SECRET")"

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
    -e "s|__DOMAIN__|$FRANKER_DOMAIN|g" \
    -e "s|__ACME_EMAIL__|$FRANKER_ACME_EMAIL|g" \
    $ROOT/stack/env.template > "$ENV_FILE"
  chmod 0600 "$ENV_FILE"
else
  log "keeping the existing .env (secrets and database are already live)"
fi

# ---- harden the compose file ----------------------------------------------

log "binding published ports to loopback"
if [ "$KEEP_ANALYTICS" = "true" ]; then
  python3 $ROOT/stack/patch-compose.py $DOCKER_DIR/docker-compose.yml --keep-analytics
else
  python3 $ROOT/stack/patch-compose.py $DOCKER_DIR/docker-compose.yml
fi

# ---- tls ------------------------------------------------------------------

log "configuring caddy for $FRANKER_DOMAIN"
sed -e "s|__DOMAIN__|$FRANKER_DOMAIN|g" -e "s|__ACME_EMAIL__|$FRANKER_ACME_EMAIL|g" \
  $ROOT/stack/Caddyfile > /etc/caddy/Caddyfile
mkdir -p /var/log/caddy && chown -R caddy:caddy /var/log/caddy
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy || systemctl restart caddy

# ---- up -------------------------------------------------------------------

log "starting the stack"
install -m 0644 $ROOT/stack/franker-supabase.service /etc/systemd/system/franker-supabase.service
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

$ROOT/scripts/migrate.sh

# ---- backups --------------------------------------------------------------

if [ "${FRANKER_BACKUPS_ENABLED:-false}" = "true" ]; then
  log "installing the nightly dump"
  install -m 0644 $ROOT/stack/franker-backup.service /etc/systemd/system/franker-backup.service
  install -m 0644 $ROOT/stack/franker-backup.timer /etc/systemd/system/franker-backup.timer
  systemctl daemon-reload
  systemctl enable --now franker-backup.timer
fi

log "done"
docker compose ps
echo
echo "api:    https://$FRANKER_DOMAIN"
echo "keys:   sudo $ROOT/scripts/print-keys.sh"
echo "studio: ssh -N -L 3000:127.0.0.1:3000 ubuntu@<this host>, then http://localhost:3000"
