/**
 * Qoqon «Балансы клиентов» Excel Общий ↔ lokal card_net.
 * Kodlar: Excel bare → lokal `qq_` + bare.
 *
 * npx tsx scripts/align-qoqon-excel-balances.ts [xlsx] [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import { mapSalesDocExcelBalanceRows } from "./lib/salesdoc-excel-balances.pure";
import {
  planExcelCardNetAlignments,
  planMissingExcelClients
} from "./lib/salesdoc-excel-card-net-align.pure";
import {
  QOQON_DOC_PREFIX,
  withBranchDocPrefix
} from "./lib/salesdoc-branch-doc-prefix.pure";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const ALIGN_PREFIX = "sd-qoqon-excel-align";

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function main() {
  assertLocal();
  const file =
    process.argv.find((a) => a.endsWith(".xlsx")) ||
    path.join(
      process.env.USERPROFILE || "",
      "Downloads",
      "Балансы клиентов ( Нет срока ) - 08.12.2026 20_33_29.xlsx"
    );
  if (!fs.existsSync(file)) throw new Error(`xlsx yo‘q: ${file}`);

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
  const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[wb.SheetNames[0]!],
    { defval: null }
  );
  const excelRaw = mapSalesDocExcelBalanceRows(
    sheetRows,
    Object.keys(sheetRows[0] ?? {})
  );
  const excel = excelRaw.map((r) => ({
    ...r,
    code: withBranchDocPrefix(r.code, QOQON_DOC_PREFIX).slice(0, 32)
  }));

  const excelCodes = [...new Set(excel.map((r) => r.code).filter(Boolean))];
  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: excelCodes },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true, name: true, is_active: true }
  });
  const have = new Set(clients.map((c) => c.client_code!).filter(Boolean));
  const missingPlan = planMissingExcelClients(excel, have);

  let created = 0;
  if (APPLY && missingPlan.length) {
    for (const m of missingPlan) {
      const row = await prisma.client.create({
        data: {
          tenant_id: TENANT,
          client_code: m.clientCode,
          name: m.name,
          region: "Qoqon",
          is_active: true,
          warehouse_id: wh.id,
          cash_desk_id: cash.id
        },
        select: { id: true, client_code: true, name: true, is_active: true }
      });
      clients.push(row);
      created += 1;
    }
  }

  const clientIds = clients.map((c) => c.id);
  const cardNet = await loadClientBalanceView(TENANT, clientIds, "card_net");
  const byCode = new Map(clients.map((c) => [c.client_code!, c]));

  const compare = [];
  let excelSum = 0;
  let saSum = 0;
  let mismatch = 0;
  for (const r of excel) {
    const c = byCode.get(r.code);
    const sa = c ? Number(cardNet.get(c.id) ?? 0) : 0;
    excelSum += r.sd;
    saSum += sa;
    const delta = Math.round((r.sd - sa) * 100) / 100;
    if (Math.abs(delta) >= 1) {
      mismatch += 1;
      compare.push({
        code: r.code,
        name: r.name,
        excel: r.sd,
        sa,
        delta,
        clientId: c?.id ?? null
      });
    }
  }
  compare.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const alignRows = compare
    .filter((r) => r.clientId != null)
    .map((r) => ({
      clientId: r.clientId!,
      clientCode: r.code,
      excel: r.excel,
      cardNet: r.sa
    }));
  const alignPlan = planExcelCardNetAlignments(alignRows, ALIGN_PREFIX);

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        file,
        excelRows: excel.length,
        matchedClients: clients.length,
        missing: missingPlan.length,
        created,
        mismatch,
        excelSum: Math.round(excelSum * 100) / 100,
        saSum: Math.round(saSum * 100) / 100,
        gap: Math.round((excelSum - saSum) * 100) / 100,
        topDiffs: compare.slice(0, 25),
        alignPlanCount: alignPlan.length,
        alignSamples: alignPlan.slice(0, 15)
      },
      null,
      2
    )
  );

  if (!APPLY) return;

  const alignAt = new Date("2026-12-07T18:59:00.000Z");
  let written = 0;
  for (const a of alignPlan) {
    const existing = await prisma.payment.findFirst({
      where: {
        tenant_id: TENANT,
        number: a.number,
        client_id: a.clientId,
        deleted_at: null
      },
      select: { id: true }
    });
    const data = {
      amount: new Prisma.Decimal(a.amount.toFixed(2)),
      entry_kind: a.entryKind,
      payment_type:
        a.entryKind === "payment" ? "Excel выравнивание" : "Excel расход",
      note: `sd-qoqon-excel-full: card_net → Excel Общий`,
      workflow_status: "confirmed",
      paid_at: alignAt,
      confirmed_at: alignAt,
      source_created_by: "Qoqon Excel sync",
      cash_desk_id: cash.id
    };
    if (existing) {
      await prisma.payment.update({ where: { id: existing.id }, data });
    } else {
      await prisma.payment.create({
        data: {
          tenant_id: TENANT,
          client_id: a.clientId,
          number: a.number,
          ...data
        }
      });
    }
    written += 1;
  }

  // card_net qayta → stored balance
  const nets = await loadClientBalanceView(
    TENANT,
    clients.map((c) => c.id),
    "card_net"
  );
  for (const c of clients) {
    const bal = nets.get(c.id) ?? new Prisma.Decimal(0);
    await prisma.clientBalance.upsert({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: c.id } },
      create: { tenant_id: TENANT, client_id: c.id, balance: bal },
      update: { balance: bal }
    });
  }

  const after = await loadClientBalanceView(
    TENANT,
    clients.map((c) => c.id),
    "card_net"
  );
  let afterSum = 0;
  let afterMismatch = 0;
  for (const r of excel) {
    const c = byCode.get(r.code);
    const sa = c ? Number(after.get(c.id) ?? 0) : 0;
    afterSum += sa;
    if (Math.abs(r.sd - sa) >= 1) afterMismatch += 1;
  }

  console.log(
    JSON.stringify(
      {
        writtenAlign: written,
        afterExcelSum: Math.round(excelSum * 100) / 100,
        afterSaSum: Math.round(afterSum * 100) / 100,
        afterGap: Math.round((excelSum - afterSum) * 100) / 100,
        afterMismatch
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
