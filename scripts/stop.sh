#!/usr/bin/env bash
# Stop the Thewton SysAdmin compose stack (volumes are kept).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

docker compose down
echo "Thewton stopped. Data volumes were preserved."
