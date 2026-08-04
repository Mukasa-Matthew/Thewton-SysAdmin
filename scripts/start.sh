#!/usr/bin/env bash
# Build and start the Thewton SysAdmin stack, then wait until the API is healthy.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "Run ./scripts/install.sh first (Docker + Compose required)." >&2
  exit 1
fi

DASHBOARD_PORT="${DASHBOARD_PORT:-3000}"
if [[ -f .env ]]; then
  # shellcheck disable=SC1091
  set -a
  # Prefer values from .env when present without overriding the shell.
  source .env
  set +a
  DASHBOARD_PORT="${DASHBOARD_PORT:-3000}"
fi

echo "Starting Thewton (docker compose up -d --build)…"
docker compose up -d --build

HEALTH_URL="http://127.0.0.1:${DASHBOARD_PORT}/api/health"
echo "Waiting for ${HEALTH_URL} …"

for _ in $(seq 1 90); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo
    echo "Thewton is up."
    echo "  Dashboard: http://localhost:${DASHBOARD_PORT}"
    echo "  Health:    ${HEALTH_URL}"
    echo
    echo "If this is a fresh install, open the dashboard and complete the setup wizard."
    exit 0
  fi
  sleep 2
done

echo "Timed out waiting for health. Check: docker compose ps && docker compose logs backend" >&2
exit 1
