/**
 * Qoqon: SalesDoc Data export — mahsulotsiz oddiy Долг → client_expense.
 * Sukut: Filial Klent (qq_y2_2300). Eski align qarzini soft-delete qiladi.
 *
 * npx tsx scripts/import-qoqon-simple-debt-export.ts [xlsx] [--client qq_y2_2300] [--apply]
 *   [--no-doc-prefix] [--allow-prod]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";
import { SALESDOC_PERECHISLENIYE_PAYMENT_NAME } from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import { QOQON_DOC_PREFIX, withBranchDocPrefix } from "./lib/salesdoc-branch-doc-prefix.pure";
import { mapSimpleDebtExportRow } from "./lib/salesdoc-simple-debt-export.pure";
import { EXCEL_SYNC_BRANCHES } from "./lib/salesdoc-excel-branch-cfg";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const COMMENT_TAG = "Qarzdorlik 2025";
const ALIGN_PREFIX = EXCEL_SYNC_BRANCHES.qoqon.alignPrefix;

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (!local && allowProd && process.env.QOQON_PROD_APPLY !== "1") {
    throw new Error("prod uchun QOQON_PROD_APPLY=1 kerak");
  }
}

function paidAtFromIso(iso: string | null): Date {
  if (!iso) return new Date("2026-07-23T06:00:00.000Z");
  return new Date(`${iso}T06:00:00.000Z`);
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const apply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  assertDbTarget(allowProd);
  const docPrefix = args.includes("--no-doc-prefix") || allowProd ? "" : QOQON_DOC_PREFIX;
  const defaultClient = docPrefix ? `${docPrefix}y2_2300` : "y2_2300";
  const clientIx = args.indexOf("--client");
  const clientCode =
    clientIx >= 0 && args[clientIx + 1] && !args[clientIx + 1]!.startsWith("--")
      ? args[clientIx + 1]!
      : defaultClient;
  const file =
    args.find((a) => a.endsWith(".xlsx")) ||
    path.join(process.env.USERPROFILE || "", "Downloads", "Data export (9).xlsx");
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

  const client = await prisma.client.findFirst({
    where: {
      tenant_id: TENANT,
      client_code: clientCode,
      warehouse_id: wh.id,
      merged_into_client_id: null
    },
    select: { id: true, client_code: true, name: true }
  });
  if (!client) throw new Error(`mijoz yo‘q: ${clientCode}`);

  const wb = XLSX.readFile(file);
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!], {
    defval: ""
  });
  const debts = rows.map(mapSimpleDebtExportRow).filter(Boolean);
  if (!debts.length) throw new Error("Excelda Долг qatori yo‘q");

  const planned = debts.map((d) => ({
    ...d!,
    number: withBranchDocPrefix(d!.docNumber, docPrefix).slice(0, 64)
  }));

  console.log(
    JSON.stringify(
      {
        dry: !apply,
        file,
        client: { id: client.id, code: client.client_code, name: client.name },
        rows: planned.map((p) => ({
          number: p.number,
          amount: p.amount,
          dateIso: p.dateIso,
          commentLen: p.comment.length,
          commentHead: p.comment.slice(0, 60)
        }))
      },
      null,
      2
    )
  );
  if (!apply) return;

  // Eski generic align soft-delete (double count bo‘lmasin)
  const alignNum = `${ALIGN_PREFIX}-${clientCode}`.slice(0, 64);
  await prisma.$executeRaw`
    UPDATE client_payments
    SET deleted_at = NOW(),
        note = COALESCE(note, '') || ' | replaced-by-simple-debt-export'
    WHERE tenant_id = ${TENANT}
      AND client_id = ${client.id}
      AND deleted_at IS NULL
      AND number = ${alignNum}
  `;

  let upserted = 0;
  for (const d of planned) {
    const paidAt = paidAtFromIso(d.dateIso);
    const existing = await prisma.payment.findFirst({
      where: {
        tenant_id: TENANT,
        client_id: client.id,
        number: d.number,
        deleted_at: null
      },
      select: { id: true }
    });
    const data = {
      amount: new Prisma.Decimal(d.amount.toFixed(2)),
      payment_type: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
      note: d.comment || COMMENT_TAG,
      entry_kind: "client_expense" as const,
      cash_desk_id: cash.id,
      workflow_status: "confirmed",
      paid_at: paidAt,
      confirmed_at: paidAt,
      received_at: paidAt
    };
    if (existing) {
      await prisma.payment.update({ where: { id: existing.id }, data });
    } else {
      await prisma.payment.create({
        data: {
          tenant_id: TENANT,
          client_id: client.id,
          number: d.number,
          ...data
        }
      });
    }
    upserted += 1;
  }

  const nets = await loadLedgerCardNetByClient(TENANT, [client.id]);
  const bal = nets.get(client.id) ?? new Prisma.Decimal(0);
  await prisma.clientBalance.upsert({
    where: { tenant_id_client_id: { tenant_id: TENANT, client_id: client.id } },
    create: { tenant_id: TENANT, client_id: client.id, balance: bal },
    update: { balance: bal }
  });

  const pays = await prisma.payment.findMany({
    where: { tenant_id: TENANT, client_id: client.id, deleted_at: null },
    select: {
      number: true,
      amount: true,
      entry_kind: true,
      payment_type: true,
      paid_at: true,
      note: true
    },
    orderBy: { id: "asc" }
  });

  console.log(
    JSON.stringify(
      {
        apply: true,
        upserted,
        balance: bal.toString(),
        pays: pays.map((p) => ({
          number: p.number,
          amount: p.amount.toString(),
          entry_kind: p.entry_kind,
          payment_type: p.payment_type,
          paid_at: p.paid_at,
          noteLen: (p.note ?? "").length,
          noteHead: (p.note ?? "").slice(0, 80)
        }))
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
