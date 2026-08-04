#!/usr/bin/env bash
# Lightweight load smoke test against a running Thewton SysAdmin instance.
# Usage:
#   ./scripts/load-test.sh
#   BASE_URL=http://localhost:3000/api REQUESTS=200 CONCURRENCY=20 ./scripts/load-test.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000/api}"
REQUESTS="${REQUESTS:-100}"
CONCURRENCY="${CONCURRENCY:-10}"
TARGET="${BASE_URL%/}/health"

if ! command -v curl >/dev/null 2>&1; then
  echo "curl is required" >&2
  exit 1
fi

if ! curl -fsS "$TARGET" >/dev/null; then
  echo "Target not healthy: $TARGET" >&2
  echo "Start the stack with ./scripts/start.sh first." >&2
  exit 1
fi

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

echo "Load smoke: ${REQUESTS} requests, concurrency ${CONCURRENCY} → ${TARGET}"

seq 1 "$REQUESTS" | xargs -P "$CONCURRENCY" -I{} bash -c '
  start=$(date +%s%3N)
  code=$(curl -s -o /dev/null -w "%{http_code}" "'"$TARGET"'")
  end=$(date +%s%3N)
  echo "$((end - start)) $code"
' > "$tmpdir/results.txt"

total="$(wc -l < "$tmpdir/results.txt" | tr -d ' ')"
ok="$(awk '$2 ~ /^2/ { c++ } END { print c+0 }' "$tmpdir/results.txt")"
fail="$((total - ok))"

read -r p50 p95 p99 max <<< "$(
  awk '{ print $1 }' "$tmpdir/results.txt" | sort -n | awk -v n="$total" '
    { a[NR]=$1 }
    END {
      if (n < 1) { print "0 0 0 0"; exit }
      printf "%d %d %d %d\n", a[int(n*0.50)+1], a[int(n*0.95)+1], a[int(n*0.99)+1], a[n]
    }'
)"

echo
echo "Results"
echo "  completed: ${total}"
echo "  HTTP 2xx:  ${ok}"
echo "  failures:  ${fail}"
echo "  latency ms — p50=${p50} p95=${p95} p99=${p99} max=${max}"

if [[ "$fail" -gt 0 ]]; then
  exit 1
fi
