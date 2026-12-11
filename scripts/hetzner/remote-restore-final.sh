#!/bin/bash
# Prod savdo_db ni DUMP_NAME dan to‘liq DROP/restore.
# Majburiy: CONFIRM_DROP_RESTORE=YES va CONFIRM_PHRASE=I_UNDERSTAND_FULL_PROD_WIPE
set -euo pipefail

CONFIRM_PHRASE_EXPECTED="I_UNDERSTAND_FULL_PROD_WIPE"
if [[ "${CONFIRM_DROP_RESTORE:-}" != "YES" ]]; then
  echo "REFUSED: CONFIRM_DROP_RESTORE=YES kerak."
  exit 2
fi
if [[ "${CONFIRM_PHRASE:-}" != "$CONFIRM_PHRASE_EXPECTED" ]]; then
  echo "REFUSED: CONFIRM_PHRASE=$CONFIRM_PHRASE_EXPECTED kerak."
  exit 2
fi

cd /opt/salec/infrastructure
set -a
# shellcheck disable=SC1091
source .env.production
set +a

DUMP_NAME="${DUMP_NAME:-}"
if [ -z "$DUMP_NAME" ]; then
  DUMP_NAME=$(basename "$(readlink -f /opt/salec/backups/salec_latest.dump)")
fi
DUMP=/opt/salec/backups/$DUMP_NAME
test -f "$DUMP"
echo "Using dump: $DUMP"
# relative symlink so docker volume sees it
ln -sfn "$DUMP_NAME" /opt/salec/backups/salec_full.dump
ln -sfn "$DUMP_NAME" /opt/salec/backups/salec_latest.dump
ls -lh /opt/salec/backups/salec_full.dump

count_sql() {
  local q="$1"
  docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "$q" 2>/dev/null || echo 0
}

PRE_ORDERS=$(count_sql "SELECT count(*) FROM orders;")
PRE_ACTIVE=$(count_sql "SELECT count(*) FROM users WHERE is_active AND dismissed_at IS NULL AND login NOT ILIKE 'DEL-%';")
PRE_CLIENTS=$(count_sql "SELECT count(*) FROM clients;")
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
SNAP_FULL="/opt/salec/backups/pre_final_full_${STAMP}.dump"

echo "Pre-restore live: orders=$PRE_ORDERS active=$PRE_ACTIVE clients=$PRE_CLIENTS"
echo "FULL snapshot → $SNAP_FULL"
docker exec salec-postgres-1 pg_dump -U postgres -d savdo_db -Fc --no-owner --no-acl -f "/tmp/pre_final_full_${STAMP}.dump"
docker cp "salec-postgres-1:/tmp/pre_final_full_${STAMP}.dump" "$SNAP_FULL"
docker exec salec-postgres-1 rm -f "/tmp/pre_final_full_${STAMP}.dump" || true
test -s "$SNAP_FULL" || {
  echo "REFUSED: full snapshot yozilmadi"
  exit 3
}

restore_from_snap() {
  local snap="$1"
  echo "ROLLBACK: $snap"
  docker exec salec-postgres-1 \
    psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='savdo_db' AND pid <> pg_backend_pid();" || true
  docker exec salec-postgres-1 \
    psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS savdo_db;"
  docker exec salec-postgres-1 \
    psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE savdo_db OWNER postgres;"
  docker run --rm --network salec_salec \
    -e PGPASSWORD="$POSTGRES_PASSWORD" \
    -v /opt/salec/backups:/backups:ro \
    postgres:18-alpine \
    pg_restore -h salec-postgres-1 -U postgres -d savdo_db --no-owner --role=postgres \
    "/backups/$(basename "$snap")" > /opt/salec/backups/pg_restore_final_rollback.log 2>&1 || true
}

echo "Stopping app..."
docker compose -f docker-compose.prod.yml --env-file .env.production stop backend frontend || true

echo "Recreate savdo_db..."
docker exec salec-postgres-1 \
  psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='savdo_db' AND pid <> pg_backend_pid();" || true
docker exec salec-postgres-1 \
  psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS savdo_db;"
docker exec salec-postgres-1 \
  psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE savdo_db OWNER postgres;"

echo "pg_restore $(date -u)..."
docker run --rm --network salec_salec \
  -e PGPASSWORD="$POSTGRES_PASSWORD" \
  -v /opt/salec/backups:/backups:ro \
  postgres:18-alpine \
  pg_restore -h salec-postgres-1 -U postgres -d savdo_db --no-owner --role=postgres \
  "/backups/$DUMP_NAME" > /opt/salec/backups/pg_restore_final.log 2>&1 || true

TABLES=$(count_sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")
CLIENTS=$(count_sql "SELECT count(*) FROM clients;")
ORDERS=$(count_sql "SELECT count(*) FROM orders;")
USERS=$(count_sql "SELECT count(*) FROM users;")
ACTIVE=$(count_sql "SELECT count(*) FROM users WHERE is_active AND dismissed_at IS NULL AND login NOT ILIKE 'DEL-%';")
PHOTOS=$(count_sql "SELECT count(*) FROM client_photo_reports;")
CPAY=$(count_sql "SELECT count(*) FROM client_payments;")
echo "PUBLIC_TABLES=$TABLES USERS=$USERS ACTIVE=$ACTIVE CLIENTS=$CLIENTS ORDERS=$ORDERS PHOTOS=$PHOTOS CLIENT_PAYMENTS=$CPAY" | tee /opt/salec/backups/restore_counts.txt

SHRINK=0
if [[ "${PRE_ORDERS:-0}" -gt 0 && "${ORDERS:-0}" -lt "${PRE_ORDERS}" ]]; then SHRINK=1; fi
if [[ "${PRE_ACTIVE:-0}" -gt 0 && "${ACTIVE:-0}" -lt "${PRE_ACTIVE}" ]]; then SHRINK=1; fi
if [[ "${PRE_CLIENTS:-0}" -gt 0 && "${CLIENTS:-0}" -lt $((PRE_CLIENTS * 95 / 100)) ]]; then SHRINK=1; fi

if [[ "$SHRINK" -eq 1 && "${ALLOW_SHRINK_OVERRIDE:-}" != "YES" ]]; then
  echo "REFUSED: data shrink — rollback"
  restore_from_snap "$SNAP_FULL"
  docker compose -f docker-compose.prod.yml --env-file .env.production up -d
  sleep 10
  curl -fsS http://127.0.0.1:4000/health || true
  echo
  echo RESTORE_ROLLED_BACK
  exit 4
fi

docker compose -f docker-compose.prod.yml --env-file .env.production up -d
sleep 10
curl -fsS http://127.0.0.1:4000/health || true
echo
if [ "${TABLES:-0}" -lt 120 ] || [ "${CLIENTS:-0}" -lt 10000 ]; then
  echo RESTORE_FAIL — rollback
  restore_from_snap "$SNAP_FULL"
  docker compose -f docker-compose.prod.yml --env-file .env.production up -d || true
  tail -40 /opt/salec/backups/pg_restore_final.log
  echo RESTORE_FAIL
  exit 1
fi
echo RESTORE_OK
