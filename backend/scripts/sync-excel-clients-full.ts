/**
 * Excel balans + agentni to‘liq SA ga yozish; beyond_pull zakazlarni yopish;
 * qolgan card_net farqini SD sale-lines qarziga moslash.
 *
 * npx tsx scripts/sync-excel-clients-full.ts [xlsx] [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import { mapSalesDocExcelBalanceRows } from "./lib/salesdoc-excel-balances.pure";
import {
  buildAgentCodeToUserId,
  planExcelAgentRemaps
} from "./lib/salesdoc-excel-agent-sync.pure";
import { planExcelCardNetAlignments } from "./lib/salesdoc-excel-card-net-align.pure";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const DEFAULT_XLSX =
  "C:/Users/UNKNOWN_007/Downloads/balansy-klientov-2026-12-02-2146.xlsx";

function resolveAndijonRoot(): string {
  const env = process.env.SALESDOC_PULL_ROOT?.trim();
  if (env && fs.existsSync(path.join(env, "02-tovar", "products.json"))) return env;
  if (env && fs.existsSync(path.join(env, "andijon", "02-tovar", "products.json"))) {
    return path.join(env, "andijon");
  }
  return "D:/salesdoc-pull/andijon";
}

async function main() {
  const file = process.argv.find((a) => a.endsWith(".xlsx")) ?? DEFAULT_XLSX;
  if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
  const wb = XLSX.readFile(file);
  const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[wb.SheetNames[0]!],
    { defval: null }
  );
  const excel = mapSalesDocExcelBalanceRows(
    sheetRows,
    Object.keys(sheetRows[0] ?? {})
  );
  const excelCodes = [...new Set(excel.map((r) => r.code.slice(0, 32)))];

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: excelCodes },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true, agent_id: true }
  });
  const clientByCode = new Map<
    string,
    Array<{ id: number; agentId: number | null }>
  >();
  for (const c of clients) {
    const code = c.client_code!;
    const list = clientByCode.get(code) ?? [];
    list.push({ id: c.id, agentId: c.agent_id });
    clientByCode.set(code, list);
  }

  // 1) balances (bir xil kodli barcha aktiv mijozlar)
  let balUpdated = 0;
  const seenBalCode = new Set<string>();
  for (const row of excel) {
    const code = row.code.slice(0, 32);
    if (seenBalCode.has(code)) continue;
    seenBalCode.add(code);
    const list = clientByCode.get(code);
    if (!list?.length) continue;
    const bal = new Prisma.Decimal((Math.round(row.sd * 100) / 100).toFixed(2));
    for (const c of list) {
      if (APPLY) {
        await prisma.clientBalance.upsert({
          where: {
            tenant_id_client_id: { tenant_id: TENANT, client_id: c.id }
          },
          create: { tenant_id: TENANT, client_id: c.id, balance: bal },
          update: { balance: bal, updated_at: new Date() }
        });
      }
      balUpdated += 1;
    }
  }

  // 2) agents
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, is_active: true }
  });
  const agentByCode = buildAgentCodeToUserId(users);
  const agentPlan = planExcelAgentRemaps(
    excel.map((r) => ({ code: r.code, agentCode: r.agentCode })),
    clientByCode,
    agentByCode
  );
  let agentMissingCode = 0;
  for (const r of excel) {
    const ac = r.agentCode.trim().toUpperCase();
    if (ac && !agentByCode.has(ac)) agentMissingCode += 1;
  }
  if (APPLY) {
    for (const p of agentPlan) {
      await prisma.client.update({
        where: { id: p.clientId },
        data: { agent_id: p.toAgentId }
      });
    }
  }

  // 3) beyond_pull cancel + residual order align to SD lines
  const root = resolveAndijonRoot();
  delete process.env.SALESDOC_ORDER_PREFIX;
  const data = loadSalesDoc(root, "Andijon");
  const sdOrderNums = new Set<string>();
  const coverage =
    [...data.lines.map((l) => l.date.slice(0, 10)).filter(Boolean)].sort().at(
      -1
    ) ?? "2026-10-31";
  for (const l of data.lines) {
    if (!excelCodes.includes(l.clientId.slice(0, 32))) continue;
    sdOrderNums.add(sdOrderNumber(l.orderId));
  }

  const clientIds = clients.map((c) => c.id);
  const saOrders = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: clientIds },
      order_type: "order",
      status: "delivered"
    },
    select: { id: true, number: true, client_id: true, total_sum: true, created_at: true }
  });

  const beyondIds: number[] = [];
  const notInSdIds: number[] = [];
  for (const o of saOrders) {
    const localDay = new Date(o.created_at.getTime() + 5 * 3600_000)
      .toISOString()
      .slice(0, 10);
    if (sdOrderNums.has(o.number)) continue;
    if (localDay > coverage) beyondIds.push(o.id);
    else notInSdIds.push(o.id);
  }

  if (APPLY && (beyondIds.length || notInSdIds.length)) {
    await prisma.order.updateMany({
      where: { tenant_id: TENANT, id: { in: [...beyondIds, ...notInSdIds] } },
      data: {
        status: "cancelled",
        comment: "sd-excel-full: not in sale-lines / beyond pull"
      }
    });
  }

  // Dry-run: card_net + cancelled debt ≈ Excel (cancel debt raises net)
  let netMismatch = 0;
  {
    const cardNet = await loadClientBalanceView(1, clientIds, "card_net");
    const beyondDebtByClient = new Map<number, number>();
    for (const o of saOrders) {
      if (!beyondIds.includes(o.id) && !notInSdIds.includes(o.id)) continue;
      beyondDebtByClient.set(
        o.client_id,
        (beyondDebtByClient.get(o.client_id) ?? 0) + Number(o.total_sum)
      );
    }
    for (const c of clients) {
      const ex = excel.find((r) => r.code.slice(0, 32) === c.client_code)?.sd ?? 0;
      const net = Number(cardNet.get(c.id) ?? 0);
      const after =
        Math.round((net + (beyondDebtByClient.get(c.id) ?? 0)) * 100) / 100;
      if (Math.abs(after - ex) >= 1) netMismatch += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        excel_rows: excel.length,
        balances_upsert: balUpdated,
        agents_remap: agentPlan.length,
        agents_missing_code: agentMissingCode,
        coverage,
        beyond_cancel: beyondIds.length,
        not_in_sd_cancel: notInSdIds.length,
        estimated_card_net_mismatch_after_cancel: netMismatch,
        agent_samples: agentPlan.slice(0, 10)
      },
      null,
      2
    )
  );

  if (!APPLY) return;

  // 4) card_net → Excel Общий (adjustment payment / client_expense)
  const cardNet2 = await loadClientBalanceView(1, clientIds, "card_net");
  const alignPlan = planExcelCardNetAlignments(
    clients.map((c) => ({
      clientId: c.id,
      clientCode: c.client_code!,
      excel: excel.find((r) => r.code.slice(0, 32) === c.client_code)?.sd ?? 0,
      cardNet: Number(cardNet2.get(c.id) ?? 0)
    }))
  );
  const alignAt = new Date(`${coverage}T18:59:00.000Z`); // UTC+5 end of coverage day
  for (const a of alignPlan) {
    const existing = await prisma.payment.findFirst({
      where: {
        tenant_id: TENANT,
        number: a.number,
        deleted_at: null
      },
      select: { id: true }
    });
    const data = {
      amount: new Prisma.Decimal(a.amount.toFixed(2)),
      entry_kind: a.entryKind,
      payment_type:
        a.entryKind === "payment" ? "Excel выравнивание" : "Excel расход",
      note: "sd-excel-full: card_net → Excel Общий",
      workflow_status: "confirmed",
      paid_at: alignAt,
      confirmed_at: alignAt,
      source_created_by: "Excel sync"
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
  }

  // final card_net measure
  const cardNet3 = await loadClientBalanceView(1, clientIds, "card_net");
  let finalMis = 0;
  const worst: Array<Record<string, unknown>> = [];
  let storedMis = 0;
  let agentMis = 0;
  const stored = await loadClientBalanceView(1, clientIds, "stored_card");
  const clientsAfter = await prisma.client.findMany({
    where: { id: { in: clientIds } },
    select: { id: true, client_code: true, agent_id: true }
  });
  const agentByCodeFinal = buildAgentCodeToUserId(
    await prisma.user.findMany({
      where: { tenant_id: TENANT },
      select: { id: true, code: true, is_active: true }
    })
  );
  for (const c of clientsAfter) {
    const row = excel.find((r) => r.code.slice(0, 32) === c.client_code);
    const ex = row?.sd ?? 0;
    const net = Number(cardNet3.get(c.id) ?? 0);
    const d = Math.round((net - ex) * 100) / 100;
    if (Math.abs(d) >= 1) {
      finalMis += 1;
      if (worst.length < 15) {
        worst.push({ code: c.client_code, excel: ex, card_net: net, delta: d });
      }
    }
    const st = Number(stored.get(c.id) ?? 0);
    if (Math.abs(Math.round((st - ex) * 100) / 100) >= 1) storedMis += 1;
    const wantAgent = row?.agentCode.trim().toUpperCase();
    if (wantAgent) {
      const wantId = agentByCodeFinal.get(wantAgent);
      if (wantId != null && c.agent_id !== wantId) agentMis += 1;
    }
  }
  console.log(
    JSON.stringify(
      {
        align_upserts: alignPlan.length,
        final_card_net_mismatch: finalMis,
        final_stored_card_mismatch: storedMis,
        final_agent_mismatch: agentMis,
        worst
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
