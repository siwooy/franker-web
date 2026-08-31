#!/usr/bin/env bash
# Turns a plain VM into a franker host: docker, caddy, the data directory, the
# on-host firewall. This is the same work cloud-init does for a terraform-built
# box, in a form you can run against a server that already exists.
#
# Runs as root, on the box, and converges rather than assumes — every step
# checks before it acts, so running it twice is a no-op.
set -euo pipefail

ROOT=/srv/franker

log() { printf '\n== %s\n' "$*"; }

[ "$(id -u)" = 0 ] || { echo "run me as root (sudo)" >&2; exit 1; }

# ---- which distro ----------------------------------------------------------
# OCI hands out both Ubuntu and Oracle Linux images and people pick either.

if command -v apt-get >/dev/null 2>&1; then
  PKG=apt
elif command -v dnf >/dev/null 2>&1; then
  PKG=dnf
else
  echo "no apt-get and no dnf — install docker, docker compose and caddy by hand" >&2
  exit 1
fi
log "package manager: $PKG"

install_pkgs() {
  case $PKG in
    apt) DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "$@" ;;
    dnf) dnf install -y -q "$@" ;;
  esac
}

log "refreshing package lists"
case $PKG in
  apt) apt-get update -qq ;;
  dnf) dnf makecache -q ;;
esac

log "base tools"
case $PKG in
  apt) install_pkgs ca-certificates curl git openssl rsync jq python3 python3-yaml debian-keyring debian-archive-keyring apt-transport-https ;;
  dnf) install_pkgs ca-certificates curl git openssl rsync jq python3 python3-pyyaml ;;
esac

# ---- docker ----------------------------------------------------------------

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  log "docker already present: $(docker --version)"
else
  log "installing docker"
  curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
  sh /tmp/get-docker.sh
  rm -f /tmp/get-docker.sh
  systemctl enable --now docker
fi

docker compose version >/dev/null 2>&1 || {
  echo "docker is installed but 'docker compose' is not — install the compose plugin" >&2
  exit 1
}

# Let the login user drive docker without sudo. Takes effect on next login.
LOGIN_USER=${SUDO_USER:-}
if [ -n "$LOGIN_USER" ] && [ "$LOGIN_USER" != root ]; then
  usermod -aG docker "$LOGIN_USER" || true
fi

# ---- caddy -----------------------------------------------------------------

if command -v caddy >/dev/null 2>&1; then
  log "caddy already present: $(caddy version | head -1)"
else
  log "installing caddy"
  case $PKG in
    apt)
      curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
        | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
      curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
        > /etc/apt/sources.list.d/caddy-stable.list
      apt-get update -qq
      install_pkgs caddy
      ;;
    dnf)
      dnf install -y -q 'dnf-command(copr)'
      dnf copr enable -y @caddy/caddy
      install_pkgs caddy
      ;;
  esac
  systemctl enable --now caddy
fi

# ---- node ------------------------------------------------------------------
# The web app is built on the box, so a deploy is one command in one place.

NEED_NODE=20
have_node() {
  command -v node >/dev/null 2>&1 &&
    [ "$(node -p 'process.versions.node.split(".")[0]')" -ge $NEED_NODE ]
}

if have_node; then
  log "node already present: $(node --version)"
else
  log "installing node $NEED_NODE"
  case $PKG in
    apt)
      curl -fsSL https://deb.nodesource.com/setup_${NEED_NODE}.x | bash -
      install_pkgs nodejs
      ;;
    dnf)
      curl -fsSL https://rpm.nodesource.com/setup_${NEED_NODE}.x | bash -
      install_pkgs nodejs
      ;;
  esac
fi

# ---- swap ------------------------------------------------------------------
# Postgres plus seven node/elixir services on a small box is happier with some.

if ! swapon --show | grep -q .; then
  log "adding 4G of swap"
  fallocate -l 4G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=4096
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# ---- the data directory ----------------------------------------------------
# If you attached a block volume, mount it at /srv/franker yourself before
# running this. Otherwise everything lives on the root disk, which is fine
# until it isn't — the check below is the warning.

log "preparing $ROOT"
mkdir -p $ROOT/stack $ROOT/scripts $ROOT/migrations $ROOT/backups $ROOT/www
# Dumps here contain every password hash and private message in the database.
chmod 700 $ROOT/backups

AVAIL_GB=$(df -BG --output=avail $ROOT | tail -1 | tr -dc '0-9')
if [ "${AVAIL_GB:-0}" -lt 20 ]; then
  echo "WARNING: only ${AVAIL_GB}G free on $ROOT. Postgres and uploads both live here." >&2
fi

# ---- on-host firewall ------------------------------------------------------
# Ubuntu images on OCI ship with a restrictive iptables chain that drops 80 and
# 443 even after you open them in the cloud security list. This is the half
# everyone forgets. The other half you do in the OCI console.

open_port() {
  local port=$1
  if iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null; then return; fi
  # Insert above the REJECT rule rather than appending below it.
  iptables -I INPUT 1 -p tcp --dport "$port" -m state --state NEW -j ACCEPT
  log "opened $port in iptables"
}

if command -v iptables >/dev/null 2>&1; then
  open_port 80
  open_port 443
  if command -v netfilter-persistent >/dev/null 2>&1; then
    netfilter-persistent save >/dev/null 2>&1 || true
  elif [ -d /etc/iptables ]; then
    iptables-save > /etc/iptables/rules.v4 || true
  fi
fi

if command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-service=http --quiet || true
  firewall-cmd --permanent --add-service=https --quiet || true
  firewall-cmd --reload --quiet || true
fi

touch $ROOT/.prepared
log "prepared. $(df -h $ROOT | tail -1)"
