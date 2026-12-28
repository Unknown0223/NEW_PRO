/**
 * Qoqon: noto‘g‘ri `qq_<raqam>` ni Excel dagi `qq_d0_*` / `qq_a0_*` ga qaytaradi.
 * Faqat `f5-` olib tashlangan bo‘lishi kerak edi — fragmentlar tiklanadi.
 *
 * npx tsx scripts/repair-qoqon-restore-sd-fragments.ts [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import XLSX from "xlsx";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import {
  bareSalesDocClientCode,
  excelCell
} from "./lib/andijon-detail-sales.pure";
import {
  parseDetailPaymentsWorkbook,
  parseDetailSalesWorkbook
} from "./lib/andijon-detail-sales-parse";
import { normalizeQoqonDocId } from "./lib/salesdoc-branch-doc-prefix.pure";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");

const UPDATE_EXPORT = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "UpdateExport 1796742883.xlsx"
);
const DETAIL_SALES = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "Детальный отчёт по продажам (08-12-2026).xlsx"
);
const DATA_EXPORT = path.join(process.env.USERPROFILE || "", "Downloads", "Data export.xlsx");

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

function digitsKey(raw: string): string {
  const m = String(raw ?? "")
    .trim()
    .match(/(\d+)\s*$/);
  return m?.[1] ?? "";
}

/** `qq_1228` kabi — fragment yo‘q. */
function isBareDigitsQoqon(code: string): boolean {
  return /^qq_\d+$/i.test(code.trim());
}

function addUnique(
  map: Map<string, string>,
  collisions: Set<string>,
  rawSd: string
): void {
  const bare = bareSalesDocClientCode(rawSd) || String(rawSd ?? "").trim();
  const full = normalizeQoqonDocId(bare);
  if (!full || isBareDigitsQoqon(full)) return;
  const key = digitsKey(full);
  if (!key) return;
  const prev = map.get(key);
  if (prev && prev !== full) {
    collisions.add(key);
    map.delete(key);
    return;
  }
  if (collisions.has(key)) return;
  map.set(key, full);
}

async function renameUnique(
  kind: "client" | "order" | "payment",
  id: number,
  next: string,
  clashQuery: () => Promise<{ id: number } | null>
): Promise<"renamed" | "merged" | "skip"> {
  if (!next) return "skip";
  const clash = await clashQuery();
  if (clash && clash.id !== id) {
    if (!APPLY) return "merged";
    if (kind === "client") {
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, client_id: id },
        data: { client_id: clash.id }
      });
      await prisma.payment.updateMany({
        where: { tenant_id: TENANT, client_id: id },
        data: { client_id: clash.id }
      });
      await prisma.client.update({
        where: { id },
        data: {
          is_active: false,
          merged_into_client_id: clash.id,
          client_code: `merged_${id}`
        }
      });
    } else if (kind === "order") {
      await prisma.order.update({
        where: { id },
        data: { number: `dup_${id}_${next}`.slice(0, 64) }
      });
    } else {
      await prisma.payment.update({
        where: { id },
        data: { number: `dup_${id}_${next}`.slice(0, 64), deleted_at: new Date() }
      });
    }
    return "merged";
  }
  if (!APPLY) return "renamed";
  if (kind === "client") {
    await prisma.client.update({ where: { id }, data: { client_code: next.slice(0, 32) } });
  } else if (kind === "order") {
    await prisma.order.update({ where: { id }, data: { number: next.slice(0, 64) } });
  } else {
    await prisma.payment.update({ where: { id }, data: { number: next.slice(0, 64) } });
  }
  return "renamed";
}

async function main() {
  assertLocal();
  for (const f of [UPDATE_EXPORT, DETAIL_SALES, DATA_EXPORT]) {
    if (!fs.existsSync(f)) throw new Error(`fayl yo‘q: ${f}`);
  }

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Qoqon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Qoqon ombor/kassa yo‘q");

  const clientMap = new Map<string, string>();
  const orderMap = new Map<string, string>();
  const payMap = new Map<string, string>();
  const clientColl = new Set<string>();
  const orderColl = new Set<string>();
  const payColl = new Set<string>();

  const ue = XLSX.readFile(UPDATE_EXPORT);
  const ueRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ue.Sheets[ue.SheetNames[0]!], {
    defval: ""
  });
  for (const r of ueRows) {
    const rawId = excelCell(r["ИД клиента"]);
    if (rawId) addUnique(clientMap, clientColl, rawId);
  }

  const sales = parseDetailSalesWorkbook(DETAIL_SALES, { dealer: "qoqon" });
  for (const line of sales.lines) {
    if (line.orderNumber) addUnique(orderMap, orderColl, line.orderNumber);
    const c = line.clientBare || bareSalesDocClientCode(line.clientCodeRaw);
    if (c) addUnique(clientMap, clientColl, c);
  }

  const paysFile = parseDetailPaymentsWorkbook(DATA_EXPORT);
  for (const p of paysFile.payments) {
    // Qoqon Data export — PMQQ agent yoki hammasi (fayl filialga tegishli)
    if (p.agentCode && !/^PMQQ/i.test(p.agentCode)) continue;
    if (p.number) addUnique(payMap, payColl, p.number);
    const c = p.clientBare || bareSalesDocClientCode(p.clientCodeRaw);
    if (c) addUnique(clientMap, clientColl, c);
    if (p.orderNumber) addUnique(orderMap, orderColl, p.orderNumber);
  }

  const stats = {
    clientsRenamed: 0,
    clientsMerged: 0,
    clientsUnmapped: 0,
    ordersRenamed: 0,
    ordersDup: 0,
    ordersUnmapped: 0,
    paysRenamed: 0,
    paysDup: 0,
    paysUnmapped: 0,
    samples: [] as string[],
    collisions: {
      clients: [...clientColl].slice(0, 10),
      orders: [...orderColl].slice(0, 10),
      pays: [...payColl].slice(0, 10)
    }
  };

  const clients = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
    select: { id: true, client_code: true }
  });
  for (const c of clients) {
    const old = c.client_code ?? "";
    if (old.startsWith("merged_")) continue;
    if (!isBareDigitsQoqon(old)) continue;
    const next = clientMap.get(digitsKey(old));
    if (!next || next === old) {
      if (!next) stats.clientsUnmapped += 1;
      continue;
    }
    if (stats.samples.length < 10) stats.samples.push(`client ${old} → ${next}`);
    const r = await renameUnique("client", c.id, next.slice(0, 32), async () =>
      prisma.client.findFirst({
        where: {
          tenant_id: TENANT,
          client_code: next.slice(0, 32),
          id: { not: c.id },
          merged_into_client_id: null
        },
        select: { id: true }
      })
    );
    if (r === "renamed") stats.clientsRenamed += 1;
    if (r === "merged") stats.clientsMerged += 1;
  }

  const orders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, number: true }
  });
  for (const o of orders) {
    if (!isBareDigitsQoqon(o.number)) continue;
    const next = orderMap.get(digitsKey(o.number));
    if (!next || next === o.number) {
      if (!next) stats.ordersUnmapped += 1;
      continue;
    }
    if (stats.samples.length < 10) stats.samples.push(`order ${o.number} → ${next}`);
    const r = await renameUnique("order", o.id, next.slice(0, 64), async () =>
      prisma.order.findFirst({
        where: {
          tenant_id: TENANT,
          warehouse_id: wh.id,
          number: next.slice(0, 64),
          id: { not: o.id }
        },
        select: { id: true }
      })
    );
    if (r === "renamed") stats.ordersRenamed += 1;
    if (r === "merged") stats.ordersDup += 1;
  }

  const pays = await prisma.payment.findMany({
    where: { tenant_id: TENANT, cash_desk_id: cash.id, deleted_at: null },
    select: { id: true, number: true }
  });
  for (const p of pays) {
    if (!p.number || !isBareDigitsQoqon(p.number)) continue;
    const next = payMap.get(digitsKey(p.number));
    if (!next || next === p.number) {
      if (!next) stats.paysUnmapped += 1;
      continue;
    }
    if (stats.samples.length < 10) stats.samples.push(`pay ${p.number} → ${next}`);
    const r = await renameUnique("payment", p.id, next.slice(0, 64), async () =>
      prisma.payment.findFirst({
        where: {
          tenant_id: TENANT,
          cash_desk_id: cash.id,
          number: next.slice(0, 64),
          deleted_at: null,
          id: { not: p.id }
        },
        select: { id: true }
      })
    );
    if (r === "renamed") stats.paysRenamed += 1;
    if (r === "merged") stats.paysDup += 1;
  }

  if (APPLY) {
    const ids = (
      await prisma.client.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
        select: { id: true }
      })
    ).map((c) => c.id);
    const nets = await loadClientBalanceView(TENANT, ids, "card_net");
    for (const id of ids) {
      const bal = nets.get(id) ?? new Prisma.Decimal(0);
      await prisma.clientBalance.upsert({
        where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
        create: { tenant_id: TENANT, client_id: id, balance: bal },
        update: { balance: bal }
      });
    }
  }

  const sample = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
    select: { client_code: true },
    orderBy: { client_code: "asc" },
    take: 8
  });
  const sampleOrd = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { number: true },
    orderBy: { id: "asc" },
    take: 8
  });

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        mapSizes: {
          clients: clientMap.size,
          orders: orderMap.size,
          pays: payMap.size
        },
        ...stats,
        afterClients: sample.map((c) => c.client_code),
        afterOrders: sampleOrd.map((o) => o.number)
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
