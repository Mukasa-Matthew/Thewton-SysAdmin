#!/usr/bin/env bash
# Install prerequisites and prepare Thewton SysAdmin for first start (Ubuntu-focused).
# Usage:
#   ./scripts/install.sh              # verify Docker; optional apt install on Ubuntu
#   ./scripts/install.sh --production # also write a .env with strong secrets
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PRODUCTION=0
SKIP_APT=0

for arg in "$@"; do
  case "$arg" in
    --production) PRODUCTION=1 ;;
    --skip-apt) SKIP_APT=1 ;;
    -h|--help)
      cat <<'EOF'
Usage: ./scripts/install.sh [--production] [--skip-apt]

  --production   Write .env with NODE_ENV=production and strong secrets
  --skip-apt     Do not attempt apt-based Docker install on Ubuntu
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

need_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    return 1
  fi
}

install_docker_ubuntu() {
  if [[ "$(id -u)" -ne 0 ]]; then
    echo "Docker is not installed. Re-run with sudo, or install Docker Engine + Compose plugin, then retry." >&2
    exit 1
  fi

  apt-get update
  apt-get install -y ca-certificates curl
  install -m 0755 -d /etc/apt/keyrings
  if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
  fi

  local codename
  codename="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${codename} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
}

if ! command -v docker >/dev/null 2>&1; then
  if [[ "$SKIP_APT" -eq 1 ]]; then
    echo "Docker is required. Install Docker Engine and the Compose plugin, then re-run." >&2
    exit 1
  fi
  if [[ -f /etc/os-release ]] && grep -qi '^ID=ubuntu' /etc/os-release; then
    echo "Docker not found — installing Docker Engine on Ubuntu…"
    install_docker_ubuntu
  else
    echo "Docker is required. Install Docker Engine + Compose plugin for your OS, then re-run." >&2
    exit 1
  fi
fi

need_cmd docker

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose plugin is required (docker compose)." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker daemon is not reachable. Start Docker (and ensure your user is in the docker group)." >&2
  exit 1
fi

if [[ "$PRODUCTION" -eq 1 ]]; then
  if [[ -f .env ]]; then
    echo ".env already exists — leaving it unchanged."
  else
    need_cmd openssl
    JWT_SECRET="$(openssl rand -hex 32)"
    ENCRYPTION_KEY="$(openssl rand -hex 32)"
    POSTGRES_PASSWORD="$(openssl rand -hex 16)"

    cp .env.example .env
    # Pass generated values via the environment (quoted heredoc — no shell expansion).
    JWT_SECRET="$JWT_SECRET" \
    ENCRYPTION_KEY="$ENCRYPTION_KEY" \
    POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
    python3 <<'PY'
import os
import re
from pathlib import Path

jwt = os.environ["JWT_SECRET"]
enc = os.environ["ENCRYPTION_KEY"]
pg = os.environ["POSTGRES_PASSWORD"]
path = Path(".env")
text = path.read_text()

def must_sub(pattern: str, repl: str, label: str) -> None:
    global text
    updated, count = re.subn(pattern, repl, text, count=1, flags=re.M)
    if count != 1:
        raise SystemExit(f"Expected to update {label} in .env.example")
    text = updated

must_sub(r"^NODE_ENV=development$", "NODE_ENV=production", "NODE_ENV")
must_sub(r"^JWT_SECRET=.*$", f"JWT_SECRET={jwt}", "JWT_SECRET")
must_sub(r"^ENCRYPTION_KEY=.*$", f"ENCRYPTION_KEY={enc}", "ENCRYPTION_KEY")
must_sub(r"^POSTGRES_PASSWORD=.*$", f"POSTGRES_PASSWORD={pg}", "POSTGRES_PASSWORD")
must_sub(
    r"^DATABASE_URL=postgresql://[^:]+:[^@]+@postgres:5432/aina$",
    f"DATABASE_URL=postgresql://aina:{pg}@postgres:5432/aina",
    "DATABASE_URL",
)
path.write_text(text)
print("Wrote .env with production secrets (NODE_ENV=production).")
PY
  fi
else
  echo "Development mode: no .env required. Use --production to generate one."
fi

echo
echo "Prerequisites OK. Start Thewton with:"
echo "  ./scripts/start.sh"
echo "Then open http://localhost:3000 (or DASHBOARD_PORT) and complete the setup wizard."
