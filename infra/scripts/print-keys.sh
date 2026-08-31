#!/usr/bin/env bash
# The values the web app and you need. The anon key is meant to be public — it
# only grants what row level security allows. The service role key bypasses RLS
# entirely: never put it in the client, never commit it.
set -euo pipefail

ENV_FILE=/srv/franker/app/docker/.env
[ -r "$ENV_FILE" ] || { echo "no $ENV_FILE yet — run bootstrap.sh first" >&2; exit 1; }

get() { grep -m1 "^$1=" "$ENV_FILE" | cut -d= -f2-; }

# shellcheck disable=SC1091
. /srv/franker/stack.env

cat <<EOF
# ---- the web app's .env (deploy.sh writes these for you on the box) ----
VITE_SUPABASE_URL=https://$FRANKER_API_DOMAIN
VITE_SUPABASE_ANON_KEY=$(get ANON_KEY)

# ---- keep these to yourself ----
SERVICE_ROLE_KEY=$(get SERVICE_ROLE_KEY)
POSTGRES_PASSWORD=$(get POSTGRES_PASSWORD)
JWT_SECRET=$(get JWT_SECRET)

# studio sign-in (over an ssh tunnel on :3000)
DASHBOARD_USERNAME=$(get DASHBOARD_USERNAME)
DASHBOARD_PASSWORD=$(get DASHBOARD_PASSWORD)
EOF
