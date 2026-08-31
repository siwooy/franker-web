#!/usr/bin/env bash
# Run this once, on the box, to put the repo there. After it, everything is
# `git pull && sudo infra/scripts/deploy.sh` from /srv/franker/repo.
#
#   curl -fsSL https://raw.githubusercontent.com/siwooy/franker-web/main/infra/scripts/box-setup.sh | sudo bash
#
# ...only works if the repo is public. It is private, so instead: paste this
# file's contents into the box, or run it after cloning by hand. It is written
# to be pasted — it has no dependencies beyond git and openssh.
set -euo pipefail

ROOT=/srv/franker
REPO=$ROOT/repo
REMOTE=${FRANKER_REPO:-git@github.com:siwooy/franker-web.git}

[ "$(id -u)" = 0 ] || { echo "run me as root (sudo)" >&2; exit 1; }

OWNER=${SUDO_USER:-root}
log() { printf '\n== %s\n' "$*"; }

command -v git >/dev/null 2>&1 || {
  if command -v apt-get >/dev/null 2>&1; then apt-get update -qq && apt-get install -y -qq git
  else dnf install -y -q git; fi
}

mkdir -p $ROOT
chown "$OWNER":"$OWNER" $ROOT

# ---- deploy key ------------------------------------------------------------
# The repo is private, so the box needs read access. A deploy key is the right
# shape for this: it is per-repository, read-only, and revoking it does not
# touch anything else you own.

KEY=/root/.ssh/franker_deploy
if [ ! -f "$KEY" ]; then
  mkdir -p /root/.ssh && chmod 700 /root/.ssh
  ssh-keygen -t ed25519 -N '' -C "franker-box" -f "$KEY" >/dev/null
  cat >> /root/.ssh/config <<EOF

Host github.com
  IdentityFile $KEY
  IdentitiesOnly yes
EOF
  chmod 600 /root/.ssh/config
fi

ssh-keyscan -t ed25519 github.com >> /root/.ssh/known_hosts 2>/dev/null
sort -u /root/.ssh/known_hosts -o /root/.ssh/known_hosts

if ! ssh -o BatchMode=yes -T git@github.com 2>&1 | grep -q "successfully authenticated"; then
  cat <<EOF

------------------------------------------------------------------------
This box cannot read the repo yet. Add its key as a deploy key:

  https://github.com/siwooy/franker-web/settings/keys/new

  title:      franker box
  key:        (the line below)
  write access: leave unchecked

$(cat "$KEY".pub)

Then run this script again.
------------------------------------------------------------------------

EOF
  exit 3
fi

# ---- the repo --------------------------------------------------------------

if [ -d $REPO/.git ]; then
  log "repo already here, updating"
  git -C $REPO fetch --prune origin
  git -C $REPO reset --hard origin/main
else
  log "cloning $REMOTE"
  git clone "$REMOTE" $REPO
fi

git config --global --add safe.directory $REPO
chmod +x $REPO/infra/scripts/*.sh

log "ready"
cat <<EOF

The repo is at $REPO. From now on:

  cd $REPO
  git pull
  sudo infra/scripts/deploy.sh

EOF
