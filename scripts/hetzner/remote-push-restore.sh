#!/bin/bash
# Lokal dump ni /opt/salec/backups/$DUMP_NAME dan savdo_db ga tiklaydi (DROP).
# XAVF: yangi operator/hodimlar dumpda bo‘lmasa yo‘qoladi.
# Majburiy: CONFIRM_DROP_RESTORE=YES
set -euo pipefail
DUMP_NAME="${DUMP_NAME:?DUMP_NAME kerak}"
if [[ "${CONFIRM_DROP_RESTORE:-}" != "YES" ]]; then
  echo "REFUSED: to‘liq DROP restore uchun CONFIRM_DROP_RESTORE=YES kerak."
  echo "Bu skript dumpda yo‘q yangi userlarni (masalan operator) o‘chirib yuboradi."
  exit 2
fi
cd /opt/salec/infrastructure
set -a
# shellcheck disable=SC1091
source .env.production
set +a

test -f "/opt/salec/backups/$DUMP_NAME"
ln -sfn "$DUMP_NAME" /opt/salec/backups/salec_latest.dump
ls -lh "/opt/salec/backups/$DUMP_NAME"

LIVE_USERS=$(docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT count(*) FROM users;" 2>/dev/null || echo 0)
LIVE_ACTIVE=$(docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT count(*) FROM users WHERE is_active;" 2>/dev/null || echo 0)
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
SNAP="/opt/salec/backups/pre_push_users_${STAMP}.dump"
echo "Pre-restore users snapshot (${LIVE_USERS} total / ${LIVE_ACTIVE} active)..."
if [[ "${LIVE_USERS:-0}" -gt 0 ]]; then
  docker exec salec-postgres-1 pg_dump -U postgres -d savdo_db -t users -t user_roles -t user_branches \
    -t slot_user_links -t warehouse_user_links -t cash_desk_user_links \
    -Fc -f "/tmp/pre_push_users_${STAMP}.dump"
  docker cp "salec-postgres-1:/tmp/pre_push_users_${STAMP}.dump" "$SNAP"
  test -s "$SNAP" || {
    echo "REFUSED: pre-restore users snapshot yozilmadi ($SNAP)"
    exit 3
  }
fi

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
  "/backups/$DUMP_NAME" > /opt/salec/backups/pg_restore_push.log 2>&1 || true

TABLES=$(docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")
CLIENTS=$(docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT count(*) FROM clients;" 2>/dev/null || echo 0)
ORDERS=$(docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT count(*) FROM orders;" 2>/dev/null || echo 0)
USERS=$(docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT count(*) FROM users;" 2>/dev/null || echo 0)
echo "PUBLIC_TABLES=$TABLES USERS=$USERS CLIENTS=$CLIENTS ORDERS=$ORDERS" | tee /opt/salec/backups/restore_push_counts.txt

docker compose -f docker-compose.prod.yml --env-file .env.production up -d
sleep 10
curl -fsS http://127.0.0.1:4000/health || true
echo
if [ "${TABLES:-0}" -lt 120 ] || [ "${CLIENTS:-0}" -lt 10000 ]; then
  echo RESTORE_FAIL
  tail -40 /opt/salec/backups/pg_restore_push.log
  exit 1
fi
echo RESTORE_OK
