# SALEC — Backup va Disaster Recovery

## Maqsadlar

| Metrika | Maqsad |
|---------|--------|
| **RPO** (Postgres, production) | Kunlik dump (~24 soat). Offsite nusxa `offsite.env` bo‘lsa qo‘shimcha. |
| **RPO** (Redis) | AOF `appendfsync everysec` |
| **RTO** (Recovery Time Objective) | 4 soat |

## PostgreSQL backup (lokal)

```bash
cd backend
export DATABASE_URL="postgresql://..."
npm run backup:pre-release
```

**Windows (PowerShell):**

```powershell
cd backend
$env:DATABASE_URL = "postgresql://..."
.\scripts\backup\pg-backup.ps1
```

Skriptlar: `backend/scripts/backup/pg-backup.sh` (bash), `pg-backup.ps1` (PowerShell) — `pg_dump` → `backups/postgres/salec_<timestamp>.sql.gz`

**Lokal retention:** default 14 kun (`BACKUP_RETENTION_DAYS`).

## Redis

Docker Compose: AOF yoqilgan (`appendonly yes`, `appendfsync everysec`).

Production Redis VPS Docker da ishlaydi. Oylik tekshiruv: konteyner `appendonly yes`, `/ready` va worker smoke.

Eski Railway Redis checklist faqat tarixiy hosting uchun; joriy production Hetzner.

## BullMQ job log

`job_log` jadvali — fon ishlar natijasi audit uchun. Worker har job tugagach yozadi.

## DR drill

```bash
bash backend/scripts/dr-drill.sh
```

**Windows:**

```powershell
cd backend
.\scripts\dr-drill.ps1
```

Drill lokal `salec_*.sql.gz` yoki `daily_*.dump` / `*.dump` borligini va yaxlitligini tekshiradi. Restore qilmaydi.

CI: `.github/workflows/dr-drill.yml` (oylik schedule + `workflow_dispatch`). Backup yo‘q bo‘lsa job yiqiladi.

## Production (Hetzner)

Kunlik nusxa: `scripts/hetzner/ops/daily-pg-backup.sh` → `/opt/salec/backups/daily_*.dump` (`pg_dump -Fc`). Cron 02:15 UTC.
Standart saqlash: 3 kun (`BACKUP_KEEP_DAYS`). `/opt/salec/backups` dagi dump va `EMERGENCY_BALLAST` o‘chirilmaydi.

Restore: `scripts/hetzner/restore-pg.sh` (`.dump` yoki `.sql.gz`). Lokal `sql.gz` uchun quyidagi `gunzip | psql` qoladi.

## Restore (qisqa)

Lokal `sql.gz`:

```bash
gunzip -c backups/postgres/salec_YYYYMMDD.sql.gz | psql "$DATABASE_URL"
cd backend && npm run db:deploy
```

Hetzner `.dump`:

```bash
bash scripts/hetzner/restore-pg.sh /opt/salec/backups/daily_YYYYMMDDTHHMMSSZ.dump
```

## Release oldidan checklist

1. Production: serverda so‘nggi `daily_*.dump` borligini tekshirish. Lokal: `npm run backup:pre-release`
2. Migratsiya rejasini ko‘rib chiqish (`prisma migrate deploy`)
3. Staging smoke (`/health`, `/ready`)
4. Rollback: oldingi dump + oldingi deploy image
