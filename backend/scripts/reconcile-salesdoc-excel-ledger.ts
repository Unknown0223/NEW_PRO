/**
 * Excel balans mijozlari: SD pull bo‘yicha ichki zakaz/to‘lov joyi+vaqtini moslashtirish.
 * Default dry-run. Yozish: --apply
 *
 * npx tsx scripts/reconcile-salesdoc-excel-ledger.ts [xlsx] [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdLedgerDate, sdOrderNumber, sdPriceTypeName } from "./lib/salesdoc-andijon-dates";
import { salesDocInstant, salesDocMonthEnd } from "./lib/salesdoc-andijon-time";
import { applyAndijonStaff } from "./lib/salesdoc-andijon-staff";
import { mapSalesDocExcelBalanceRows } from "./lib/salesdoc-excel-balances.pure";
import { classifySalesDocOrders } from "./lib/salesdoc-excel-ledger-reconcile.pure";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
function resolveAndijonRoot(): string {
  const env = process.env.SALESDOC_PULL_ROOT?.trim();
  if (!env) return "D:/salesdoc-pull/andijon";
  // SALESDOC_PULL_ROOT ba’zan dealer ildizi (…/andijon), ba’zan ota papka
  if (fs.existsSync(path.join(env, "02-tovar", "products.json"))) return env;
  if (fs.existsSync(path.join(env, "andijon", "02-tovar", "products.json"))) {
    return path.join(env, "andijon");
  }
  return env;
}
const ROOT = resolveAndijonRoot();
const APPLY = process.argv.includes("--apply");
const DEFAULT_XLSX =
  "C:/Users/UNKNOWN_007/Downloads/balansy-klientov-2026-12-02-2146.xlsx";

function loadExcelCodes(file: string): Set<string> {
  if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
  const wb = XLSX.readFile(file);
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[wb.SheetNames[0]!],
    { defval: null }
  );
  return new Set(
    mapSalesDocExcelBalanceRows(rows, Object.keys(rows[0] ?? {})).map((r) =>
      r.code.slice(0, 32)
    )
  );
}

async function main() {
  const file = process.argv.find((a) => a.endsWith(".xlsx")) ?? DEFAULT_XLSX;
  const excelCodes = loadExcelCodes(file);
  delete process.env.SALESDOC_ORDER_PREFIX;
  const data = loadSalesDoc(ROOT, "Andijon");
  const staff = await applyAndijonStaff(prisma, data);

  const sdAgg = new Map<
    string,
    {
      orderId: string;
      number: string;
      clientId: string;
      date: string;
      dateLoad: string;
      dateDeliver: string;
      sum: number;
      agentId: string;
      storeId: string;
      expId: string;
      comment: string;
      priceTypeId: string;
      lines: { productId: string; qty: number; sum: number }[];
    }
  >();
  for (const line of data.lines) {
    if (!excelCodes.has(line.clientId.slice(0, 32))) continue;
    let o = sdAgg.get(line.orderId);
    if (!o) {
      o = {
        orderId: line.orderId,
        number: sdOrderNumber(line.orderId),
        clientId: line.clientId,
        date: line.date,
        dateLoad: "",
        dateDeliver: "",
        sum: 0,
        agentId: line.agentId,
        storeId: line.storeId,
        expId: line.expId,
        comment: line.comment,
        priceTypeId: line.priceTypeId,
        lines: []
      };
      sdAgg.set(line.orderId, o);
    }
    o.sum += line.sum;
    if (line.dateLoad && !o.dateLoad) o.dateLoad = line.dateLoad;
    if (line.dateDeliver && !o.dateDeliver) o.dateDeliver = line.dateDeliver;
    o.lines.push({ productId: line.productId, qty: line.qty, sum: line.sum });
  }

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: [...excelCodes] },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true }
  });
  const clientIdByCode = new Map(clients.map((c) => [c.client_code!, c.id]));
  const codeById = new Map(clients.map((c) => [c.id, c.client_code!]));
  const clientIds = clients.map((c) => c.id);

  const saOrdersRaw = await prisma.order.findMany({
    where: { tenant_id: TENANT, client_id: { in: clientIds } },
    select: {
      id: true,
      number: true,
      client_id: true,
      status: true,
      order_type: true,
      total_sum: true,
      created_at: true
    }
  });
  const sdCoverageEnd = [...sdAgg.values()]
    .map((o) => o.date.slice(0, 10))
    .filter(Boolean)
    .sort()
    .at(-1) ?? null;
  const classified = classifySalesDocOrders({
    excelCodes,
    sdCoverageEnd,
    sdOrders: [...sdAgg.values()].map((o) => ({
      orderId: o.orderId,
      number: o.number,
      clientId: o.clientId,
      date: o.date,
      sum: o.sum
    })),
    saOrders: saOrdersRaw.map((o) => ({
      id: o.id,
      number: o.number,
      clientId: o.client_id,
      clientCode: codeById.get(o.client_id) ?? "",
      status: o.status,
      orderType: o.order_type,
      totalSum: Number(o.total_sum),
      createdAt: o.created_at.toISOString()
    }))
  });

  // Payments: clock sync
  const sdPay = data.cash.filter(
    (c) => excelCodes.has(c.clientId.slice(0, 32)) && c.sum > 0
  );
  const payNums = sdPay.map((c) => sdOrderNumber(c.id));
  const saPays = await prisma.payment.findMany({
    where: { tenant_id: TENANT, number: { in: payNums }, deleted_at: null },
    select: { id: true, number: true, paid_at: true }
  });
  const saPayByNum = new Map(saPays.map((p) => [p.number!, p]));
  const payUpdates: Array<{ id: number; paid_at: Date }> = [];
  for (const c of sdPay) {
    const sa = saPayByNum.get(sdOrderNumber(c.id));
    if (!sa) continue;
    const want = salesDocInstant(c.date);
    if (!sa.paid_at || Math.abs(want.getTime() - sa.paid_at.getTime()) > 60_000) {
      payUpdates.push({ id: sa.id, paid_at: want });
    }
  }

  // Matched order time sync
  const saByNum = new Map(saOrdersRaw.map((o) => [o.number, o]));
  const orderTimeUpdates: Array<{ id: number; created_at: Date; due: Date }> = [];
  for (const o of sdAgg.values()) {
    const sa = saByNum.get(o.number);
    if (!sa) continue;
    const day = sdLedgerDate(o.date, o.dateLoad, o.dateDeliver);
    const want = salesDocInstant(day);
    if (Math.abs(want.getTime() - sa.created_at.getTime()) > 60_000) {
      orderTimeUpdates.push({
        id: sa.id,
        created_at: want,
        due: salesDocMonthEnd(day)
      });
    }
  }

  const summary = {
    apply: APPLY,
    excel_clients: excelCodes.size,
    sd_coverage_end: sdCoverageEnd,
    pay_time_updates: payUpdates.length,
    order_time_updates: orderTimeUpdates.length,
    phantom_delivered: classified.phantomDelivered.length,
    phantom_sum: classified.phantomDelivered.reduce((s, o) => s + o.totalSum, 0),
    beyond_pull: classified.beyondPull.length,
    beyond_pull_sum: classified.beyondPull.reduce((s, o) => s + o.totalSum, 0),
    missing_sales: classified.missingSales.length,
    missing_sales_sum: classified.missingSales.reduce((s, o) => s + o.sum, 0),
    missing_returns: classified.missingReturns.length,
    samples: {
      phantom: classified.phantomDelivered.slice(0, 8).map((o) => o.number),
      beyondPull: classified.beyondPull.slice(0, 8).map((o) => o.number),
      missingReturns: classified.missingReturns.slice(0, 8).map((o) => o.number)
    }
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!APPLY) return;

  // 1) payment clocks
  for (let i = 0; i < payUpdates.length; i += 500) {
    const chunk = payUpdates.slice(i, i + 500);
    const ids = chunk.map((x) => x.id);
    const ats = chunk.map((x) => x.paid_at);
    await prisma.$executeRaw`
      UPDATE client_payments AS p
      SET paid_at = v.at
      FROM unnest(${ids}::int[], ${ats}::timestamptz[]) AS v(id, at)
      WHERE p.id = v.id AND p.tenant_id = ${TENANT}
    `;
  }

  // 2) order clocks
  for (const u of orderTimeUpdates) {
    await prisma.order.update({
      where: { id: u.id },
      data: { created_at: u.created_at, consignment_due_date: u.due }
    });
  }

  // 3) cancel phantoms
  if (classified.phantomDelivered.length) {
    await prisma.order.updateMany({
      where: {
        tenant_id: TENANT,
        id: { in: classified.phantomDelivered.map((o) => o.id) }
      },
      data: {
        status: "cancelled",
        comment: "sd-excel-reconcile: phantom (yo‘q SD pull)"
      }
    });
  }

  // 4) insert missing sales + returns
  const products = await prisma.product.findMany({
    where: { tenant_id: TENANT, sell_code: { not: null } },
    select: { id: true, sell_code: true }
  });
  const productBySd = new Map(products.map((p) => [p.sell_code as string, p.id]));

  const toInsert = [
    ...classified.missingSales.map((m) => ({ m, type: "order" as const })),
    ...classified.missingReturns.map((m) => ({ m, type: "return" as const }))
  ];
  let inserted = 0;
  let lines = 0;
  for (const { m, type } of toInsert) {
    const full = sdAgg.get(m.orderId);
    const cid = clientIdByCode.get(m.clientId);
    if (!full || !cid) continue;
    const day = sdLedgerDate(full.date, full.dateLoad, full.dateDeliver);
    const total = Math.round(Math.abs(full.sum) * 100) / 100;
    const created = await prisma.order.create({
      data: {
        tenant_id: TENANT,
        number: full.number,
        client_id: cid,
        agent_id: full.agentId
          ? staff.userByKey.get(`AG-${full.agentId}`) ?? null
          : null,
        expeditor_user_id: full.expId
          ? staff.userByKey.get(`EX-${full.expId}`) ?? null
          : null,
        warehouse_id: staff.storeWh.get(full.storeId) ?? staff.whMainId,
        order_type: type,
        status: type === "return" ? "returned" : "delivered",
        total_sum: total,
        comment: full.comment || "sd-excel-reconcile: gap",
        created_at: salesDocInstant(day),
        consignment_due_date: salesDocMonthEnd(day),
        payment_method_ref: "pm-naxt",
        price_type: full.priceTypeId ? sdPriceTypeName(full.priceTypeId) : null
      }
    });
    inserted += 1;
    const itemRows: Prisma.OrderItemCreateManyInput[] = [];
    for (const line of full.lines) {
      const pid = productBySd.get(line.productId);
      if (!pid || line.qty === 0) continue;
      const qty = type === "return" ? -Math.abs(line.qty) : line.qty;
      const sum = type === "return" ? -Math.abs(line.sum) : line.sum;
      const price = qty !== 0 ? Math.round((sum / qty) * 100) / 100 : 0;
      itemRows.push({
        order_id: created.id,
        product_id: pid,
        qty,
        price,
        total: Math.round(sum * 100) / 100
      });
    }
    if (itemRows.length) {
      lines += (await prisma.orderItem.createMany({ data: itemRows })).count;
    }
  }

  // 5) payment order_id / desk / agent from SD (batch)
  const allOrderNums = [
    ...new Set(
      sdPay
        .map((c) => (c.orderId && c.orderId !== "0" ? sdOrderNumber(c.orderId) : ""))
        .filter(Boolean)
    )
  ];
  const orderPkRows = await prisma.order.findMany({
    where: { tenant_id: TENANT, number: { in: allOrderNums } },
    select: { id: true, number: true }
  });
  const orderPkByNum = new Map(orderPkRows.map((o) => [o.number, o.id]));
  const payIds: number[] = [];
  const payOrderIds: Array<number | null> = [];
  const payDesks: number[] = [];
  const payAgents: Array<number | null> = [];
  for (const c of sdPay) {
    const sa = saPayByNum.get(sdOrderNumber(c.id));
    if (!sa) continue;
    payIds.push(sa.id);
    payOrderIds.push(
      c.orderId && c.orderId !== "0"
        ? orderPkByNum.get(sdOrderNumber(c.orderId)) ?? null
        : null
    );
    payDesks.push(staff.cashByBox.get(c.cashbox) ?? staff.cashMainId);
    payAgents.push(c.agentId ? staff.userByKey.get(`AG-${c.agentId}`) ?? null : null);
  }
  for (let i = 0; i < payIds.length; i += 1000) {
    const ids = payIds.slice(i, i + 1000);
    const oids = payOrderIds.slice(i, i + 1000).map((x) => x ?? 0);
    const desks = payDesks.slice(i, i + 1000);
    const agents = payAgents.slice(i, i + 1000).map((x) => x ?? 0);
    await prisma.$executeRaw`
      UPDATE client_payments AS p
      SET order_id = CASE WHEN v.oid = 0 THEN NULL ELSE v.oid END,
          cash_desk_id = v.desk,
          ledger_agent_id = CASE WHEN v.ag = 0 THEN p.ledger_agent_id ELSE v.ag END
      FROM unnest(
        ${ids}::int[],
        ${oids}::int[],
        ${desks}::int[],
        ${agents}::int[]
      ) AS v(id, oid, desk, ag)
      WHERE p.id = v.id AND p.tenant_id = ${TENANT}
    `;
  }

  console.log(
    JSON.stringify(
      {
        applied: true,
        orders_inserted: inserted,
        order_lines: lines,
        pay_meta: payIds.length,
        phantoms_cancelled: classified.phantomDelivered.length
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
