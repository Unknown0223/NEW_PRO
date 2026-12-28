#!/usr/bin/env bash
# Prod Qoqon: cutoff dan oldinni tozalash + yig‘ilgan Excel + staff slot (parol o‘zgarmaydi).
# Prefiks yo‘q (ombor f5-WH); dekabr jonli saqlanadi.
# Konteyner /app ichida:
#   QOQON_PROD_APPLY=1 \
#   SALES_XLSX=/app/tmp/qoqon/sales.xlsx \
#   PAY_XLSX=/app/tmp/qoqon/payments.xlsx \
#   CLIENTS_XLSX=/app/tmp/qoqon/clients.xlsx \
#   BALANCES_XLSX=/app/tmp/qoqon/balances.xlsx \
#   SIMPLE_DEBT_XLSX=/app/tmp/qoqon/data-export-9.xlsx \
#   bash scripts/prod-qoqon-cutoff-reload.sh
set -euo pipefail
CUTOFF="${QOQON_LIVE_CUTOFF:-2026-12-01}"
SALES="${SALES_XLSX:?SALES_XLSX kerak}"
PAY="${PAY_XLSX:?PAY_XLSX kerak}"
CLIENTS="${CLIENTS_XLSX:-}"
BALANCES="${BALANCES_XLSX:-}"
SIMPLE_DEBT="${SIMPLE_DEBT_XLSX:-}"
export QOQON_PROD_APPLY=1

echo "[0] counts before"
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p=new PrismaClient();
const cut=new Date('${CUTOFF}T00:00:00+05:00');
const wh=await p.warehouse.findFirst({where:{tenant_id:1,code:'f5-WH'}});
const pre=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{lt:cut}}});
const dec=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{gte:cut}}});
console.log(JSON.stringify({pre,dec,wh:wh?.id}));
await p.\$disconnect();
"

echo "[1] wipe before cutoff"
npx tsx scripts/wipe-qoqon-before-cutoff.ts --cutoff "$CUTOFF" --apply --allow-prod

if [[ -n "$CLIENTS" ]]; then
  echo "[2] clients UpdateExport (no prefix)"
  npx tsx scripts/import-qoqon-updateexport-clients.ts "$CLIENTS" --allow-prod --no-doc-prefix
else
  echo "[2] clients skip (CLIENTS_XLSX yo‘q)"
fi

echo "[3] import detail before cutoff (no qq_ prefix on prod)"
npx tsx scripts/complete-qoqon-detail-import.ts "$SALES" "$PAY" --before-cutoff "$CUTOFF" --no-doc-prefix --allow-prod

if [[ -n "$BALANCES" ]]; then
  echo "[4] Qarzdorlik 2025 / Консигнация tag"
  npx tsx scripts/apply-qoqon-qarzdorlik-from-balances-excel.ts "$BALANCES" --apply --allow-prod --no-doc-prefix
else
  echo "[4] balances skip"
fi

if [[ -n "$SIMPLE_DEBT" ]]; then
  echo "[5] Filial Klent simple debt"
  npx tsx scripts/import-qoqon-simple-debt-export.ts "$SIMPLE_DEBT" --apply --allow-prod --no-doc-prefix --client y2_2300
else
  echo "[5] simple debt skip"
fi

echo "[6] staff slots (no password)"
npx tsx scripts/align-qoqon-staff-slots-no-password.ts "$SALES" --apply --allow-prod

echo "[7] counts after"
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p=new PrismaClient();
const cut=new Date('${CUTOFF}T00:00:00+05:00');
const wh=await p.warehouse.findFirst({where:{tenant_id:1,code:'f5-WH'}});
const desk=await p.cashDesk.findFirst({where:{tenant_id:1,name:{contains:'Qoqon',mode:'insensitive'}}});
const pre=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{lt:cut}}});
const dec=await p.order.count({where:{tenant_id:1,warehouse_id:wh.id,created_at:{gte:cut}}});
const paysDec=desk?await p.payment.count({where:{tenant_id:1,deleted_at:null,cash_desk_id:desk.id,paid_at:{gte:cut}}}):null;
const paysPre=desk?await p.payment.count({where:{tenant_id:1,deleted_at:null,cash_desk_id:desk.id,paid_at:{lt:cut}}}):null;
console.log(JSON.stringify({pre,dec,paysPre,paysDec,wh:wh?.id,desk:desk?.id}));
await p.\$disconnect();
"

echo "DONE"
