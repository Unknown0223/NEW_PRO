#!/usr/bin/env bash
# Prod Andijon: cutoff dan oldinni tozalash + detail Excel + staff slot (parol o‘zgarmaydi).
# Konteyner /app ichida:
#   ANDIJON_PROD_APPLY=1 \
#   SALES_XLSX=/data/andijon/sales.xlsx \
#   PAY_XLSX=/data/andijon/pay.xlsx \
#   bash scripts/prod-andijon-cutoff-reload.sh
set -euo pipefail
CUTOFF="${ANDIJON_LIVE_CUTOFF:-2026-12-01}"
SALES="${SALES_XLSX:?SALES_XLSX kerak}"
PAY="${PAY_XLSX:?PAY_XLSX kerak}"
export ANDIJON_PROD_APPLY=1

echo "[0] counts before"
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p=new PrismaClient();
const cut=new Date('${CUTOFF}T00:00:00+05:00');
const wh=await p.warehouse.findFirst({where:{tenant_id:1,code:'001'}});
const pre=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{lt:cut}}});
const dec=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{gte:cut}}});
console.log(JSON.stringify({pre,dec,wh:wh?.id}));
await p.\$disconnect();
"

echo "[1] wipe before cutoff"
npx tsx scripts/wipe-andijon-before-cutoff.ts --cutoff "$CUTOFF" --apply --allow-prod

echo "[2] import detail before cutoff"
npx tsx scripts/complete-andijon-detail-import.ts "$SALES" "$PAY" --before-cutoff "$CUTOFF" --allow-prod

echo "[3] staff slots (no password)"
npx tsx scripts/align-andijon-staff-slots-no-password.ts "$SALES" --apply --allow-prod

echo "[4] counts after"
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p=new PrismaClient();
const cut=new Date('${CUTOFF}T00:00:00+05:00');
const wh=await p.warehouse.findFirst({where:{tenant_id:1,code:'001'}});
const pre=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{lt:cut}}});
const dec=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{gte:cut}}});
const pays=await p.payment.count({where:{tenant_id:1,deleted_at:null,client:{warehouse_id:wh.id}}});
console.log(JSON.stringify({pre,dec,pays,wh:wh?.id}));
await p.\$disconnect();
"

echo "DONE"
