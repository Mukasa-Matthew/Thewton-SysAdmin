#!/usr/bin/env bash
# Stop the AINA compose stack (volumes are kept).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

docker compose down
echo "AINA stopped. Data volumes were preserved."
