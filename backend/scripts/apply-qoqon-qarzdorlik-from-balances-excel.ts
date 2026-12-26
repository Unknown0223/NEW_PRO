/**
 * Qoqon «Балансы клиентов» Excel:
 * Qarzdorlik 2025 + Консигнация summalarini SA da
 * Перечисление + konsignatsiya + comment «Qarzdorlik 2025» qiladi.
 *
 * Faqat Excel Общий ≈ SA card_net (1 so‘m) bo‘lgan mijozlar.
 *
 * npx tsx scripts/apply-qoqon-qarzdorlik-from-balances-excel.ts [xlsx] [--apply]
 *   [--no-doc-prefix] [--allow-prod]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";
import {
  SALESDOC_PERECHISLENIYE_PAYMENT_ID,
  SALESDOC_PERECHISLENIYE_PAYMENT_NAME
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import { parseSalesDocExcelNumber } from "./lib/salesdoc-excel-balances.pure";
import { QOQON_DOC_PREFIX, withBranchDocPrefix } from "./lib/salesdoc-branch-doc-prefix.pure";
import { bareSalesDocClientCode } from "./lib/andijon-detail-sales.pure";
import {
  excelObshiyMatchesCardNet,
  planQarzdorlikOrderTags,
  qarzdorlikAlignExpenseNumber,
  qarzdorlikTargetFromExcelRow
} from "./lib/salesdoc-qarzdorlik-excel-tag.pure";
import { EXCEL_SYNC_BRANCHES } from "./lib/salesdoc-excel-branch-cfg";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const COMMENT = "Qarzdorlik 2025";
const ALIGN_PREFIX = EXCEL_SYNC_BRANCHES.qoqon.alignPrefix;

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.QOQON_PROD_APPLY !== "1") {
    throw new Error("prod uchun QOQON_PROD_APPLY=1 kerak");
  }
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const apply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  assertDbTarget(allowProd);
  const docPrefix = args.includes("--no-doc-prefix") || allowProd ? "" : QOQON_DOC_PREFIX;
  const file =
    args.find((a) => a.endsWith(".xlsx")) ||
    path.join(
      process.env.USERPROFILE || "",
      "Downloads",
      "Балансы клиентов ( Нет срока ) - 09.12.2026 09_56_59.xlsx"
    );
  if (!fs.existsSync(file)) throw new Error(`fayl yo‘q: ${file}`);

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Qoqon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Qoqon ombor/kassa yo‘q");

  const wb = XLSX.readFile(file);
  const sheet = wb.Sheets[wb.SheetNames[0]!];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

  type ExcelHit = {
    bare: string;
    code: string;
    name: string;
    obshiy: number;
    target: number;
  };
  const excelHits: ExcelHit[] = [];
  for (const r of rows) {
    const rawId = String(r["ИД клиента"] ?? "").trim();
    if (!rawId) continue;
    const bare = bareSalesDocClientCode(rawId);
    const code = withBranchDocPrefix(bare, docPrefix).slice(0, 32);
    const obshiy = parseSalesDocExcelNumber(r["Общий"]);
    const target = qarzdorlikTargetFromExcelRow({
      qarzdorlik2025: parseSalesDocExcelNumber(r["Qarzdorlik 2025"]),
      konsignatsiya: parseSalesDocExcelNumber(r["Консигнация"])
    });
    if (target < 1) continue;
    excelHits.push({
      bare,
      code,
      name: String(r["Название клиента"] ?? "").trim(),
      obshiy,
      target
    });
  }

  const codes = [...new Set(excelHits.map((h) => h.code))];
  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      client_code: { in: codes },
      is_active: true,
      merged_into_client_id: null
    },
    select: { id: true, client_code: true }
  });
  const byCode = new Map(clients.map((c) => [c.client_code!, c.id]));
  const nets = await loadLedgerCardNetByClient(TENANT, clients.map((c) => c.id));

  let skippedNoClient = 0;
  let skippedMismatch = 0;
  let plannedClients = 0;
  const orderIds = new Set<number>();
  const remainderPlans: Array<{
    clientId: number;
    clientCode: string;
    amount: number;
    number: string;
  }> = [];

  for (const hit of excelHits) {
    const clientId = byCode.get(hit.code);
    if (!clientId) {
      skippedNoClient += 1;
      continue;
    }
    const cardNet = Number(nets.get(clientId)?.toString() ?? 0);
    if (!excelObshiyMatchesCardNet(hit.obshiy, cardNet)) {
      skippedMismatch += 1;
      continue;
    }
    const orders = await prisma.order.findMany({
      where: {
        tenant_id: TENANT,
        client_id: clientId,
        warehouse_id: wh.id,
        order_type: "order",
        status: { in: ["delivered", "shipped"] },
        total_sum: { gt: 0 }
      },
      select: { id: true, total_sum: true, created_at: true },
      orderBy: [{ created_at: "asc" }, { id: "asc" }]
    });
    const plan = planQarzdorlikOrderTags(
      clientId,
      hit.code,
      hit.target,
      orders.map((o) => ({
        id: o.id,
        totalSum: Number(o.total_sum.toString()),
        createdAtMs: o.created_at.getTime()
      }))
    );
    if (!plan) continue;
    plannedClients += 1;
    for (const id of plan.orderIds) orderIds.add(id);
    if (plan.remainder >= 1) {
      remainderPlans.push({
        clientId,
        clientCode: hit.code,
        amount: plan.remainder,
        number: qarzdorlikAlignExpenseNumber(hit.code, ALIGN_PREFIX)
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        dry: !apply,
        file,
        excelWithTarget: excelHits.length,
        skippedNoClient,
        skippedMismatch,
        plannedClients,
        ordersToTag: orderIds.size,
        remainderExpenses: remainderPlans.length,
        sampleRemainder: remainderPlans.slice(0, 5)
      },
      null,
      2
    )
  );

  if (!apply) return;

  const ids = [...orderIds];
  let ordersUpdated = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    ordersUpdated += (
      await prisma.order.updateMany({
        where: { id: { in: chunk } },
        data: {
          price_type: COMMENT,
          payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
          is_consignment: true,
          comment: COMMENT
        }
      })
    ).count;
  }

  let expensesUpserted = 0;
  for (const rem of remainderPlans) {
    const existing = await prisma.payment.findFirst({
      where: {
        tenant_id: TENANT,
        client_id: rem.clientId,
        number: rem.number,
        deleted_at: null
      },
      select: { id: true }
    });
    const amount = new Prisma.Decimal(rem.amount.toFixed(2));
    if (existing) {
      await prisma.payment.update({
        where: { id: existing.id },
        data: {
          amount,
          payment_type: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
          note: COMMENT,
          entry_kind: "client_expense",
          cash_desk_id: cash.id
        }
      });
    } else {
      await prisma.payment.create({
        data: {
          tenant_id: TENANT,
          client_id: rem.clientId,
          number: rem.number.slice(0, 64),
          amount,
          payment_type: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
          note: COMMENT,
          entry_kind: "client_expense",
          cash_desk_id: cash.id,
          workflow_status: "confirmed",
          paid_at: new Date("2025-01-01T06:00:00.000Z"),
          confirmed_at: new Date("2025-01-01T06:00:00.000Z")
        }
      });
    }
    expensesUpserted += 1;
  }

  const taggedClientIds = new Set<number>();
  if (ids.length) {
    const rows = await prisma.order.findMany({
      where: { id: { in: ids } },
      select: { client_id: true }
    });
    for (const r of rows) taggedClientIds.add(r.client_id);
  }
  for (const r of remainderPlans) taggedClientIds.add(r.clientId);

  const balIds = [...taggedClientIds];
  const freshNets = await loadLedgerCardNetByClient(TENANT, balIds);
  for (const id of balIds) {
    const bal = freshNets.get(id) ?? new Prisma.Decimal(0);
    await prisma.clientBalance.upsert({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
      create: { tenant_id: TENANT, client_id: id, balance: bal },
      update: { balance: bal }
    });
  }

  console.log(
    JSON.stringify(
      {
        apply: true,
        ordersUpdated,
        expensesUpserted,
        balancesRefreshed: balIds.length,
        sampleDismart: await prisma.order.findMany({
          where: {
            client: { client_code: "qq_b1_2320" },
            warehouse_id: wh.id
          },
          select: {
            number: true,
            total_sum: true,
            price_type: true,
            payment_method_ref: true,
            is_consignment: true,
            comment: true
          },
          orderBy: { number: "asc" }
        })
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
