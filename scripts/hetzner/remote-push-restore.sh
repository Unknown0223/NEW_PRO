#!/bin/bash
# Lokal/dump ni /opt/salec/backups/$DUMP_NAME dan savdo_db ga tiklaydi (DROP).
# XAVF: dumpda yo‘q yangi savdo/hodimlar yo‘qoladi.
#
# Majburiy env:
#   CONFIRM_DROP_RESTORE=YES
#   CONFIRM_PHRASE=I_UNDERSTAND_FULL_PROD_WIPE
# Ixtiyoriy:
#   ALLOW_SHRINK_OVERRIDE=YES  — live dan kamroq orders/users bo‘lsa ham davom (rollback o‘chadi)
set -euo pipefail

DUMP_NAME="${DUMP_NAME:?DUMP_NAME kerak}"
CONFIRM_PHRASE_EXPECTED="I_UNDERSTAND_FULL_PROD_WIPE"

if [[ "${CONFIRM_DROP_RESTORE:-}" != "YES" ]]; then
  echo "REFUSED: to‘liq DROP restore uchun CONFIRM_DROP_RESTORE=YES kerak."
  echo "Bu skript dumpda yo‘q yangi savdo va userlarni o‘chirib yuboradi."
  exit 2
fi
if [[ "${CONFIRM_PHRASE:-}" != "$CONFIRM_PHRASE_EXPECTED" ]]; then
  echo "REFUSED: CONFIRM_PHRASE=$CONFIRM_PHRASE_EXPECTED kerak (to‘liq prod wipe)."
  exit 2
fi

# Lokal aksit_push dump odatda prod kunlik dumpdan eski — alohida bayroq
if [[ "$DUMP_NAME" == aksit_push_* && "${ALLOW_STALE_LOCAL_PUSH:-}" != "YES" ]]; then
  echo "REFUSED: aksit_push_* dump prodni eski lokal DB bilan almashtiradi (savdo/hodim yo‘qoladi)."
  echo "Faqat ataylab kerak bo‘lsa: ALLOW_STALE_LOCAL_PUSH=YES"
  exit 2
fi

cd /opt/salec/infrastructure
set -a
# shellcheck disable=SC1091
source .env.production
set +a

DUMP_PATH="/opt/salec/backups/$DUMP_NAME"
test -f "$DUMP_PATH"
ln -sfn "$DUMP_NAME" /opt/salec/backups/salec_latest.dump
ls -lh "$DUMP_PATH"

count_sql() {
  local q="$1"
  docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "$q" 2>/dev/null || echo 0
}

PRE_USERS=$(count_sql "SELECT count(*) FROM users;")
PRE_ACTIVE=$(count_sql "SELECT count(*) FROM users WHERE is_active AND dismissed_at IS NULL AND login NOT ILIKE 'DEL-%';")
PRE_ORDERS=$(count_sql "SELECT count(*) FROM orders;")
PRE_CLIENTS=$(count_sql "SELECT count(*) FROM clients;")
PRE_MAX_ORDER_AT=$(count_sql "SELECT COALESCE(max(created_at)::text,'') FROM orders;")
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
SNAP_USERS="/opt/salec/backups/pre_push_users_${STAMP}.dump"
SNAP_FULL="/opt/salec/backups/pre_push_full_${STAMP}.dump"

echo "Pre-restore live: users=$PRE_USERS active=$PRE_ACTIVE orders=$PRE_ORDERS clients=$PRE_CLIENTS max_order_at=$PRE_MAX_ORDER_AT"

if [[ "${PRE_USERS:-0}" -gt 0 ]]; then
  echo "Users snapshot → $SNAP_USERS"
  docker exec salec-postgres-1 pg_dump -U postgres -d savdo_db -t users -t user_roles -t user_branches \
    -t slot_user_links -t warehouse_user_links -t cash_desk_user_links \
    -Fc -f "/tmp/pre_push_users_${STAMP}.dump"
  docker cp "salec-postgres-1:/tmp/pre_push_users_${STAMP}.dump" "$SNAP_USERS"
  test -s "$SNAP_USERS" || {
    echo "REFUSED: pre-restore users snapshot yozilmadi ($SNAP_USERS)"
    exit 3
  }
fi

echo "FULL DB snapshot (rollback uchun) → $SNAP_FULL"
docker exec salec-postgres-1 pg_dump -U postgres -d savdo_db -Fc --no-owner --no-acl -f "/tmp/pre_push_full_${STAMP}.dump"
docker cp "salec-postgres-1:/tmp/pre_push_full_${STAMP}.dump" "$SNAP_FULL"
docker exec salec-postgres-1 rm -f "/tmp/pre_push_full_${STAMP}.dump" "/tmp/pre_push_users_${STAMP}.dump" || true
test -s "$SNAP_FULL" || {
  echo "REFUSED: full pre-restore snapshot yozilmadi ($SNAP_FULL)"
  exit 3
}

restore_from_snap() {
  local snap="$1"
  echo "ROLLBACK: tiklanmoqda $snap ..."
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
    "/backups/$(basename "$snap")" > /opt/salec/backups/pg_restore_push_rollback.log 2>&1 || true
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
  "/backups/$DUMP_NAME" > /opt/salec/backups/pg_restore_push.log 2>&1 || true

TABLES=$(count_sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")
CLIENTS=$(count_sql "SELECT count(*) FROM clients;")
ORDERS=$(count_sql "SELECT count(*) FROM orders;")
USERS=$(count_sql "SELECT count(*) FROM users;")
ACTIVE=$(count_sql "SELECT count(*) FROM users WHERE is_active AND dismissed_at IS NULL AND login NOT ILIKE 'DEL-%';")
echo "PUBLIC_TABLES=$TABLES USERS=$USERS ACTIVE=$ACTIVE CLIENTS=$CLIENTS ORDERS=$ORDERS" | tee /opt/salec/backups/restore_push_counts.txt
echo "PRE_ORDERS=$PRE_ORDERS PRE_ACTIVE=$PRE_ACTIVE PRE_CLIENTS=$PRE_CLIENTS" | tee -a /opt/salec/backups/restore_push_counts.txt

SHRINK=0
if [[ "${PRE_ORDERS:-0}" -gt 0 && "${ORDERS:-0}" -lt "${PRE_ORDERS}" ]]; then
  echo "WARN: orders shrunk $PRE_ORDERS → $ORDERS"
  SHRINK=1
fi
if [[ "${PRE_ACTIVE:-0}" -gt 0 && "${ACTIVE:-0}" -lt "${PRE_ACTIVE}" ]]; then
  echo "WARN: active users shrunk $PRE_ACTIVE → $ACTIVE"
  SHRINK=1
fi
if [[ "${PRE_CLIENTS:-0}" -gt 0 && "${CLIENTS:-0}" -lt $((PRE_CLIENTS * 95 / 100)) ]]; then
  echo "WARN: clients shrunk >5% $PRE_CLIENTS → $CLIENTS"
  SHRINK=1
fi

if [[ "$SHRINK" -eq 1 && "${ALLOW_SHRINK_OVERRIDE:-}" != "YES" ]]; then
  echo "REFUSED: restore live dan kamroq ma'lumot qoldirdi — avtomatik rollback."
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
  echo "RESTORE_FAIL — rollback uriniladi"
  restore_from_snap "$SNAP_FULL"
  docker compose -f docker-compose.prod.yml --env-file .env.production up -d || true
  tail -40 /opt/salec/backups/pg_restore_push.log
  echo RESTORE_FAIL
  exit 1
fi
echo RESTORE_OK
echo "Pre-full snapshot saqlangan: $SNAP_FULL"
