#!/usr/bin/env bash
# Prod: faqat Qoqon to‘liq qayta import.
# SALESDOC_PULL_ROOT=/data/salesdoc-pull SALESDOC_STAFF_PASSWORD=unknown bash scripts/prod-reimport-qoqon-only.sh
set -euo pipefail
ROOT="${SALESDOC_PULL_ROOT:-/app/salesdoc-pull}"
export SALESDOC_PULL_ROOT="$ROOT"
export SALESDOC_STAFF_PASSWORD="${SALESDOC_STAFF_PASSWORD:-unknown}"
export SALESDOC_ONLY="${SALESDOC_ONLY:-qoqon}"

echo "[1] Wipe Qoqon docs (f5-WH)"
npx tsx scripts/wipe-branch-docs.ts f5-WH

echo "[2] Wipe Qoqon clients + balances (warehouse f5-WH)"
npx tsx scripts/wipe-branch-clients.ts f5-WH || echo "WARN client wipe partial"

echo "[3] Marked import --staff"
npx tsx scripts/import-salesdoc-marked.ts "$ROOT/qoqon" Qoqon 5 --staff

echo "[4] Gaps"
npx tsx scripts/import-salesdoc-branch-gaps.ts "$ROOT/qoqon" Qoqon 5

echo "[5] Agents/expeditors + workplaces"
npx tsx scripts/fix-salesdoc-order-agents.ts

echo "[6] Duplicate name merge"
npx tsx scripts/merge-salesdoc-duplicate-staff.ts

echo "[7] Recent 60d order staff activate"
npx tsx scripts/activate-salesdoc-recent-order-staff.ts 60

echo "[8] Qoqon staff passwords"
npx tsx scripts/set-branch-staff-password.ts unknown

echo "[9] Verify"
npx tsx scripts/verify-salesdoc-marked-db.ts || true

echo "DONE qoqon-only"
