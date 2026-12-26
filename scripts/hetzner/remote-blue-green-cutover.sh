#!/usr/bin/env bash
# Blue-green cutover: yangi konteyner parallel ochiladi → Traefik ko‘chiriladi →
# compose recreate (foydalanuvchi green da) → Traefik qayta asosiy nomga.
# Chaqirish: infrastructure/ dan, .env.production bilan.
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
TRAEFIK_YML="${TRAEFIK_YML:-/data/coolify/proxy/dynamic/salec.yml}"
DO_BACKEND="${DO_BACKEND:-1}"
DO_FRONTEND="${DO_FRONTEND:-1}"
DO_WORKER="${DO_WORKER:-1}"

wait_url() {
  local url=$1
  local name=$2
  local n=0
  while [ "$n" -lt 90 ]; do
    code=$(curl -sS -o /dev/null -w '%{http_code}' --connect-timeout 2 --max-time 5 "$url" || echo 000)
    if [ "$code" = "200" ] || [ "$code" = "301" ] || [ "$code" = "302" ]; then
      echo "WAIT_OK_${name} HTTP ${code}"
      return 0
    fi
    n=$((n + 1))
    sleep 2
  done
  echo "WAIT_FAIL_${name} last_http=${code}" >&2
  return 1
}

# coolify tarmog‘idan green DNS tekshiruvi
wait_green() {
  local host=$1
  local port=$2
  local path=$3
  local name=$4
  local n=0
  while [ "$n" -lt 90 ]; do
    code=$(
      docker run --rm --network coolify curlimages/curl:8.5.0 \
        -sS -o /dev/null -w '%{http_code}' --connect-timeout 2 --max-time 5 \
        "http://${host}:${port}${path}" 2>/dev/null || echo 000
    )
    if [ "$code" = "200" ] || [ "$code" = "301" ] || [ "$code" = "302" ]; then
      echo "WAIT_OK_${name} HTTP ${code}"
      return 0
    fi
    n=$((n + 1))
    sleep 2
  done
  echo "WAIT_FAIL_${name} last_http=${code}" >&2
  return 1
}

set_traefik_url() {
  local kind=$1 # backend|frontend
  local host=$2
  local port=$3
  test -f "$TRAEFIK_YML"
  cp -a "$TRAEFIK_YML" "${TRAEFIK_YML}.bak-bg"
  python3 - "$TRAEFIK_YML" "$kind" "$host" "$port" <<'PY'
import re, sys
path, kind, host, port = sys.argv[1:5]
text = open(path, encoding="utf-8").read()
if kind == "backend":
    text2, n = re.subn(
        r"http://salec-backend[^:\s\"]+:4000",
        f"http://{host}:{port}",
        text,
    )
elif kind == "frontend":
    text2, n = re.subn(
        r"http://salec-frontend[^:\s\"]+:3000",
        f"http://{host}:{port}",
        text,
    )
else:
    raise SystemExit(f"bad kind {kind}")
if n < 1:
    raise SystemExit(f"traefik replace failed kind={kind} host={host}")
open(path, "w", encoding="utf-8").write(text2)
print(f"TRAEFIK_{kind}_URL http://{host}:{port} (n={n})")
PY
  # file provider odatda 1–3s ichida yuklaydi
  sleep 2
}

start_green_backend() {
  docker rm -f salec-backend-green >/dev/null 2>&1 || true
  # compose run: host port band qilmaydi; volume/env backend service dan
  SKIP_PRISMA_MIGRATE=1 docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
    run -d --name salec-backend-green --no-deps \
    -e SKIP_PRISMA_MIGRATE=1 \
    --entrypoint sh \
    backend -c 'exec sh /app/scripts/docker-start.sh'
  docker network connect coolify salec-backend-green 2>/dev/null || true
}

start_green_frontend() {
  docker rm -f salec-frontend-green >/dev/null 2>&1 || true
  # Image CMD: npm run start (host port band qilinmaydi)
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
    run -d --name salec-frontend-green --no-deps \
    frontend
  docker network connect coolify salec-frontend-green 2>/dev/null || true
}

if [ "$DO_BACKEND" = "1" ]; then
  echo "Pre-migrate (eski API hali Traefik orqali ishlaydi)..."
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
    run --rm --no-deps --entrypoint sh backend -c 'npx prisma migrate deploy'

  echo "Start backend green..."
  start_green_backend
  wait_green salec-backend-green 4000 /health backend_green

  echo "Traefik → backend green"
  set_traefik_url backend salec-backend-green 4000

  echo "Recreate compose backend (foydalanuvchi green da)..."
  SKIP_PRISMA_MIGRATE=1 docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
    up -d --no-deps --force-recreate backend
  docker network connect coolify salec-backend-1 2>/dev/null || true
  wait_url 'http://127.0.0.1:4000/health' backend_primary

  echo "Traefik → salec-backend-1"
  set_traefik_url backend salec-backend-1 4000
  docker rm -f salec-backend-green >/dev/null 2>&1 || true

  if [ "$DO_WORKER" = "1" ]; then
    echo "Recreate worker..."
    SKIP_PRISMA_MIGRATE=1 docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
      up -d --no-deps --force-recreate worker
  fi
fi

if [ "$DO_FRONTEND" = "1" ]; then
  echo "Start frontend green..."
  start_green_frontend
  wait_green salec-frontend-green 3000 /login frontend_green

  echo "Traefik → frontend green"
  set_traefik_url frontend salec-frontend-green 3000

  echo "Recreate compose frontend (foydalanuvchi green da)..."
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
    up -d --no-deps --force-recreate frontend
  docker network connect coolify salec-frontend-1 2>/dev/null || true
  wait_url 'http://127.0.0.1:3000/login' frontend_primary

  echo "Traefik → salec-frontend-1"
  set_traefik_url frontend salec-frontend-1 3000
  docker rm -f salec-frontend-green >/dev/null 2>&1 || true
fi

echo BLUE_GREEN_OK
