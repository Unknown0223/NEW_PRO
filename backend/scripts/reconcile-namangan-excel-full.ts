/**
 * Namangan Excel (Общий) = SA truth: balans, agent, dostavchik;
 * Excelda yo‘q Namangan mijozlarining qarzini 0 qiladi (filial jami Excelga teng).
 *
 * npx tsx scripts/reconcile-namangan-excel-full.ts [xlsx] [--apply]
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import { mapSalesDocExcelBalanceRows } from "./lib/salesdoc-excel-balances.pure";
import {
  buildAgentCodeToUserId,
  planExcelAgentRemaps,
  primaryExcelAgentCode
} from "./lib/salesdoc-excel-agent-sync.pure";
import {
  buildExpeditorNameToUserId,
  planExcelExpeditorRemaps
} from "./lib/salesdoc-excel-expeditor-sync.pure";
import { planExcelCardNetAlignments } from "./lib/salesdoc-excel-card-net-align.pure";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const NOTE = "sd-namangan-excel-full";
const ALIGN = "sd-namangan-excel-align";
const DEFAULT_XLSX =
  "C:/Users/UNKNOWN_007/Downloads/Балансы клиентов ( Нет срока ) - 03.12.2026 02_38_25.xlsx";

async function upsertAlign(
  clientId: number,
  number: string,
  entryKind: "payment" | "client_expense",
  amount: number,
  paidAt: Date
) {
  const existing = await prisma.payment.findFirst({
    where: { tenant_id: TENANT, number, client_id: clientId, deleted_at: null },
    select: { id: true }
  });
  const data = {
    amount: new Prisma.Decimal(amount.toFixed(2)),
    entry_kind: entryKind,
    payment_type: entryKind === "payment" ? "Excel выравнивание" : "Excel расход",
    note: `${NOTE}: card_net → Excel Общий`,
    workflow_status: "confirmed",
    paid_at: paidAt,
    confirmed_at: paidAt,
    source_created_by: "Namangan Excel sync"
  };
  if (existing) {
    await prisma.payment.update({ where: { id: existing.id }, data });
  } else {
    await prisma.payment.create({
      data: { tenant_id: TENANT, client_id: clientId, number, ...data }
    });
  }
}

async function main() {
  const file = process.argv.find((a) => a.endsWith(".xlsx")) ?? DEFAULT_XLSX;
  if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
  const wb = XLSX.readFile(file);
  const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[wb.SheetNames[0]!]!,
    { defval: null }
  );
  const excel = mapSalesDocExcelBalanceRows(
    sheetRows,
    Object.keys(sheetRows[0] ?? {})
  ).map((r) => ({
    ...r,
    agentCode: primaryExcelAgentCode(r.agentCode)
  }));
  const excelCodes = new Set(excel.map((r) => r.code.slice(0, 32)));
  const excelSum = Math.round(excel.reduce((s, r) => s + r.sd, 0) * 100) / 100;

  const namWh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f2-WH" },
    select: { id: true }
  });
  if (!namWh) throw new Error("f2-WH topilmadi");

  const namClients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      merged_into_client_id: null,
      OR: [
        { warehouse_id: namWh.id },
        { region: { contains: "Namangan", mode: "insensitive" } }
      ]
    },
    select: { id: true, client_code: true, agent_id: true }
  });

  const excelClients = namClients.filter((c) =>
    excelCodes.has(c.client_code ?? "")
  );
  const outsideClients = namClients.filter(
    (c) => c.client_code && !excelCodes.has(c.client_code)
  );

  const clientByCode = new Map<string, Array<{ id: number; agentId: number | null }>>();
  for (const c of excelClients) {
    const code = c.client_code!;
    const list = clientByCode.get(code) ?? [];
    list.push({ id: c.id, agentId: c.agent_id });
    clientByCode.set(code, list);
  }

  // 1) balances for excel rows
  let balUpsert = 0;
  for (const row of excel) {
    const list = clientByCode.get(row.code.slice(0, 32));
    if (!list?.length) continue;
    const bal = new Prisma.Decimal(row.sd.toFixed(2));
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
      balUpsert += 1;
    }
  }

  // 2) zero outside
  let zeroed = 0;
  if (APPLY) {
    for (const c of outsideClients) {
      await prisma.clientBalance.upsert({
        where: {
          tenant_id_client_id: { tenant_id: TENANT, client_id: c.id }
        },
        create: {
          tenant_id: TENANT,
          client_id: c.id,
          balance: new Prisma.Decimal(0)
        },
        update: { balance: new Prisma.Decimal(0), updated_at: new Date() }
      });
      zeroed += 1;
    }
  } else {
    zeroed = outsideClients.length;
  }

  // 3) agents
  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, name: true, role: true, is_active: true }
  });
  const agentByCode = buildAgentCodeToUserId(users);
  const agentPlan = planExcelAgentRemaps(
    excel.map((r) => ({ code: r.code, agentCode: r.agentCode })),
    clientByCode,
    agentByCode
  );
  if (APPLY) {
    for (const p of agentPlan) {
      await prisma.client.update({
        where: { id: p.clientId },
        data: { agent_id: p.toAgentId }
      });
    }
  }

  // 4) expeditors on assignment slot 1
  const assigns = await prisma.clientAgentAssignment.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: excelClients.map((c) => c.id) },
      slot: 1
    },
    select: { client_id: true, expeditor_user_id: true }
  });
  const expCurrent = new Map(
    assigns.map((a) => [a.client_id, a.expeditor_user_id])
  );
  const expByName = buildExpeditorNameToUserId(users);
  const expPlan = planExcelExpeditorRemaps(
    excel.map((r) => ({ code: r.code, expeditor: r.expeditor })),
    new Map(
      [...clientByCode.entries()].map(([k, v]) => [k, v.map((x) => ({ id: x.id }))])
    ),
    expByName,
    expCurrent
  );
  let expMissing = 0;
  for (const r of excel) {
    const n = r.expeditor.split(/[,;]/)[0]?.trim().toLowerCase() ?? "";
    if (n && !expByName.has(n)) expMissing += 1;
  }
  if (APPLY) {
    for (const p of expPlan) {
      const agentId =
        agentPlan.find((a) => a.clientId === p.clientId)?.toAgentId ??
        excelClients.find((c) => c.id === p.clientId)?.agent_id ??
        null;
      await prisma.clientAgentAssignment.upsert({
        where: { client_id_slot: { client_id: p.clientId, slot: 1 } },
        create: {
          tenant_id: TENANT,
          client_id: p.clientId,
          slot: 1,
          agent_id: agentId,
          expeditor_user_id: p.toExpeditorId,
          auto_assign_status: "assigned",
          lock_type: "none"
        },
        update: {
          expeditor_user_id: p.toExpeditorId,
          ...(agentId != null ? { agent_id: agentId } : {})
        }
      });
    }
  }

  // 5) beyond/phantom cancel for excel clients
  process.env.SALESDOC_ORDER_PREFIX = "f2-";
  const data = loadSalesDoc("D:/salesdoc-pull/namangan", "Namangan");
  const sdNums = new Set(
    data.lines
      .filter((l) => excelCodes.has(l.clientId.slice(0, 32)))
      .map((l) => sdOrderNumber(l.orderId))
  );
  const coverage =
    [...data.lines.map((l) => l.date.slice(0, 10)).filter(Boolean)].sort().at(
      -1
    ) ?? "2026-10-24";
  const saOrders = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: excelClients.map((c) => c.id) },
      order_type: "order",
      status: "delivered"
    },
    select: { id: true, number: true, created_at: true }
  });
  const cancelIds: number[] = [];
  for (const o of saOrders) {
    if (sdNums.has(o.number)) continue;
    cancelIds.push(o.id);
  }
  if (APPLY && cancelIds.length) {
    await prisma.order.updateMany({
      where: { tenant_id: TENANT, id: { in: cancelIds } },
      data: {
        status: "cancelled",
        comment: `${NOTE}: not in sale-lines`
      }
    });
  }

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        excel_rows: excel.length,
        excel_sum: excelSum,
        bal_upsert: balUpsert,
        zero_outside: zeroed,
        agents_remap: agentPlan.length,
        expeditor_remap: expPlan.length,
        expeditor_missing: expMissing,
        cancel_orders: cancelIds.length,
        coverage
      },
      null,
      2
    )
  );

  if (!APPLY) return;

  // 6) card_net align: excel targets + outside → 0
  // Outside: eski SD/Excel align qatorlari o‘zini qarzdorlik qilib qo‘ygan bo‘lsa
  // upsert kind flip (+X) beradi — avval soft-delete, keyin qoldiqni tekislash.
  const outsideIds = outsideClients.map((c) => c.id);
  if (outsideIds.length) {
    await prisma.payment.updateMany({
      where: {
        tenant_id: TENANT,
        client_id: { in: outsideIds },
        deleted_at: null,
        OR: [
          { number: { startsWith: `${ALIGN}-` } },
          { number: { startsWith: "sd-namangan-align-" } }
        ]
      },
      data: {
        deleted_at: new Date(),
        note: `${NOTE}: drop align (outside → 0)`
      }
    });
  }

  const allIds = namClients.map((c) => c.id);
  const cardNet = await loadClientBalanceView(1, allIds, "card_net");
  const alignAt = new Date(`${coverage}T18:59:00.000Z`);
  const alignRows = [
    ...excelClients.map((c) => ({
      clientId: c.id,
      clientCode: c.client_code!,
      excel: excel.find((r) => r.code === c.client_code)?.sd ?? 0,
      cardNet: Number(cardNet.get(c.id) ?? 0)
    })),
    ...outsideClients.map((c) => ({
      clientId: c.id,
      clientCode: c.client_code!,
      excel: 0,
      cardNet: Number(cardNet.get(c.id) ?? 0)
    }))
  ];
  const alignPlan = planExcelCardNetAlignments(alignRows, ALIGN);
  for (const a of alignPlan) {
    await upsertAlign(a.clientId, a.number, a.entryKind, a.amount, alignAt);
  }

  // final audit
  const stored2 = await loadClientBalanceView(1, allIds, "stored_card");
  const net2 = await loadClientBalanceView(1, allIds, "card_net");
  let storedSum = 0;
  let netSum = 0;
  let excelStoredMis = 0;
  let excelNetMis = 0;
  let outsideMis = 0;
  const worst: Array<Record<string, unknown>> = [];
  for (const c of namClients) {
    const st = Number(stored2.get(c.id) ?? 0);
    const net = Number(net2.get(c.id) ?? 0);
    storedSum += st;
    netSum += net;
    const inExcel = excelCodes.has(c.client_code ?? "");
    const target = inExcel
      ? excel.find((r) => r.code === c.client_code)?.sd ?? 0
      : 0;
    if (Math.abs(st - target) >= 1 || Math.abs(net - target) >= 1) {
      if (inExcel) {
        if (Math.abs(st - target) >= 1) excelStoredMis += 1;
        if (Math.abs(net - target) >= 1) excelNetMis += 1;
      } else outsideMis += 1;
      if (worst.length < 12) {
        worst.push({
          code: c.client_code,
          target,
          stored: st,
          card_net: net
        });
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        align_upserts: alignPlan.length,
        nam_stored_sum: Math.round(storedSum * 100) / 100,
        nam_card_net_sum: Math.round(netSum * 100) / 100,
        excel_sum: excelSum,
        excel_stored_mismatch: excelStoredMis,
        excel_card_net_mismatch: excelNetMis,
        outside_nonzero_mismatch: outsideMis,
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
