#!/usr/bin/env bash
# Prod Namangan: cutoff dan oldinni tozalash + detail Excel + staff slot (parol o‘zgarmaydi).
# Prefiks yo‘q (ombor f2-WH); dekabr jonli saqlanadi.
# Konteyner /app ichida:
#   NAMANGAN_PROD_APPLY=1 \
#   SALES_XLSX=/app/tmp/namangan/sales.xlsx \
#   PAY_XLSX=/app/tmp/namangan/pay.xlsx \
#   bash scripts/prod-namangan-cutoff-reload.sh
set -euo pipefail
CUTOFF="${NAMANGAN_LIVE_CUTOFF:-2026-12-01}"
SALES="${SALES_XLSX:?SALES_XLSX kerak}"
PAY="${PAY_XLSX:?PAY_XLSX kerak}"
export NAMANGAN_PROD_APPLY=1

echo "[0] counts before"
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p=new PrismaClient();
const cut=new Date('${CUTOFF}T00:00:00+05:00');
const wh=await p.warehouse.findFirst({where:{tenant_id:1,code:'f2-WH'}});
const pre=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{lt:cut}}});
const dec=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{gte:cut}}});
console.log(JSON.stringify({pre,dec,wh:wh?.id}));
await p.\$disconnect();
"

echo "[1] wipe before cutoff"
npx tsx scripts/wipe-namangan-before-cutoff.ts --cutoff "$CUTOFF" --apply --allow-prod

echo "[2] import detail before cutoff (no nm_ prefix on prod)"
npx tsx scripts/complete-namangan-detail-import.ts "$SALES" "$PAY" --before-cutoff "$CUTOFF" --no-doc-prefix --allow-prod

echo "[3] staff slots (no password)"
npx tsx scripts/align-namangan-staff-slots-no-password.ts "$SALES" --apply --allow-prod

echo "[4] counts after"
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p=new PrismaClient();
const cut=new Date('${CUTOFF}T00:00:00+05:00');
const wh=await p.warehouse.findFirst({where:{tenant_id:1,code:'f2-WH'}});
const desk=await p.cashDesk.findFirst({where:{tenant_id:1,name:{contains:'Namangan',mode:'insensitive'}}});
const pre=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{lt:cut}}});
const dec=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{gte:cut}}});
const paysDec=await p.payment.count({where:{tenant_id:1,deleted_at:null,cash_desk_id:desk.id,paid_at:{gte:cut}}});
const paysPre=await p.payment.count({where:{tenant_id:1,deleted_at:null,cash_desk_id:desk.id,paid_at:{lt:cut}}});
console.log(JSON.stringify({pre,dec,paysPre,paysDec,wh:wh?.id,desk:desk?.id}));
await p.\$disconnect();
"

echo "DONE"
