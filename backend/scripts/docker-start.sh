#!/bin/sh
set -e

# Default: Asia/Tashkent (UTC+5) — Railway/container UTC bo‘lsa ham
export TZ="${TZ:-Asia/Tashkent}"

# Deploy paytida migrate oldindan qilinadi (SKIP_PRISMA_MIGRATE=1) —
# recreate oynasida API tezroq ochiladi (502 qisqaradi).
if [ "${SKIP_PRISMA_MIGRATE:-0}" = "1" ]; then
  echo "[start] prisma migrate skipped (SKIP_PRISMA_MIGRATE=1)"
else
  echo "[start] prisma migrate deploy..."
  npx prisma migrate deploy
fi

echo "[start] background worker..."
node dist/src/worker/index.js &
WORKER_PID=$!

cleanup() {
  echo "[start] shutdown worker pid=$WORKER_PID"
  kill -TERM "$WORKER_PID" 2>/dev/null || true
  wait "$WORKER_PID" 2>/dev/null || true
}
trap cleanup TERM INT

echo "[start] API server..."
node dist/src/index.js &
API_PID=$!

wait "$API_PID"
EXIT=$?
cleanup
exit "$EXIT"
