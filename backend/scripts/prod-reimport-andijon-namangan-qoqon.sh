#!/usr/bin/env bash
# Prod: Andijon/Namangan/Qoqon to‘liq qayta import (+ VS tozalash, recent staff).
# Ishga tushirish (backend konteyner /app ichida):
#   SALESDOC_PULL_ROOT=/data/salesdoc-pull SALESDOC_STAFF_PASSWORD=unknown bash scripts/prod-reimport-andijon-namangan-qoqon.sh
set -euo pipefail
ROOT="${SALESDOC_PULL_ROOT:-/data/salesdoc-pull}"
export SALESDOC_PULL_ROOT="$ROOT"
export SALESDOC_STAFF_PASSWORD="${SALESDOC_STAFF_PASSWORD:-unknown}"

echo "[1] VS omborlar"
npx tsx scripts/cleanup-salesdoc-vs-warehouses.ts

echo "[2] Wipe Andijon/Namangan/Qoqon docs"
npx tsx scripts/wipe-branch-docs.ts 001 f2-WH f5-WH

echo "[3] Marked import --staff"
npx tsx scripts/import-salesdoc-marked.ts "$ROOT/andijon" Andijon 1 --staff
npx tsx scripts/import-salesdoc-marked.ts "$ROOT/namangan" Namangan 2 --staff
npx tsx scripts/import-salesdoc-marked.ts "$ROOT/qoqon" Qoqon 5 --staff

echo "[4] Gaps"
npx tsx scripts/import-salesdoc-branch-gaps.ts "$ROOT/andijon" Andijon 1
npx tsx scripts/import-salesdoc-branch-gaps.ts "$ROOT/namangan" Namangan 2
npx tsx scripts/import-salesdoc-branch-gaps.ts "$ROOT/qoqon" Qoqon 5

echo "[5] Agents/expeditors + workplaces"
npx tsx scripts/fix-salesdoc-order-agents.ts

echo "[6] Duplicate name merge"
npx tsx scripts/merge-salesdoc-duplicate-staff.ts

echo "[7] Recent 60d order staff activate"
npx tsx scripts/activate-salesdoc-recent-order-staff.ts 60

echo "[8] Passwords"
npx tsx scripts/set-branch-staff-password.ts unknown

echo "[9] Verify"
npx tsx scripts/verify-salesdoc-marked-db.ts || true

echo "DONE"
