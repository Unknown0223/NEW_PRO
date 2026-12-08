/** Andijon batafsil savdo/to‘lovni lokal DB ga yozish. */
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  bareSalesDocClientCode,
  isConsignmentPriceType,
  monthEndDue,
  paymentMethodRefForPriceType
} from "./andijon-detail-sales.pure";
import type { DetailOrderAgg, DetailPayment } from "./andijon-detail-sales-parse";
import {
  buildExpeditorNameToUserId,
  primaryExcelExpeditorName
} from "./salesdoc-excel-expeditor-sync.pure";

const TENANT = 1;
const POMPI_DIRECTION_ID = 1;

export type ApplyStats = {
  ordersCreated: number;
  ordersSkippedExisting: number;
  ordersSkippedNoClient: number;
  orderLines: number;
  bonusLines: number;
  consignmentOrders: number;
  paymentsCreated: number;
  paymentsSkippedExisting: number;
  paymentsTimestampsRepaired: number;
  paymentsSkippedNoClient: number;
  paymentsSkippedNoAmount: number;
  missingProducts: number;
  missingAgents: number;
  missingExpeditors: number;
  orderIdLinked: number;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function applyAndijonDetailSales(
  prisma: PrismaClient,
  orders: Map<string, DetailOrderAgg>,
  payments: DetailPayment[],
  opts: { dryRun?: boolean } = {}
): Promise<ApplyStats> {
  const dry = Boolean(opts.dryRun);
  const stats: ApplyStats = {
    ordersCreated: 0,
    ordersSkippedExisting: 0,
    ordersSkippedNoClient: 0,
    orderLines: 0,
    bonusLines: 0,
    consignmentOrders: 0,
    paymentsCreated: 0,
    paymentsSkippedExisting: 0,
    paymentsTimestampsRepaired: 0,
    paymentsSkippedNoClient: 0,
    paymentsSkippedNoAmount: 0,
    missingProducts: 0,
    missingAgents: 0,
    missingExpeditors: 0,
    orderIdLinked: 0
  };

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  if (!wh) throw new Error("Andijon ombori (001) yo‘q");

  const cash =
    (await prisma.cashDesk.findFirst({
      where: { tenant_id: TENANT, name: { contains: "Andijon", mode: "insensitive" } },
      select: { id: true }
    })) ??
    (await prisma.cashDesk.findFirst({ where: { tenant_id: TENANT }, select: { id: true } }));
  if (!cash) throw new Error("Andijon kassa yo‘q");

  // Avvalo Andijon omboridagi kartalar; keyin boshqa ombor (bir xil bare ID).
  const clients = await prisma.client.findMany({
    where: { tenant_id: TENANT, client_code: { not: null } },
    select: { id: true, client_code: true, warehouse_id: true }
  });
  const clientByCode = new Map<string, number>();
  const ranked = [...clients].sort((a, b) => {
    const aa = a.warehouse_id === wh.id ? 0 : 1;
    const bb = b.warehouse_id === wh.id ? 0 : 1;
    return aa - bb;
  });
  for (const c of ranked) {
    const code = (c.client_code ?? "").trim();
    if (!code) continue;
    if (!clientByCode.has(code)) clientByCode.set(code, c.id);
    const bare = bareSalesDocClientCode(code);
    if (bare && !clientByCode.has(bare)) clientByCode.set(bare, c.id);
  }

  const products = await prisma.product.findMany({
    where: { tenant_id: TENANT, sell_code: { not: null } },
    select: { id: true, sell_code: true, sku: true, name: true }
  });
  const productBySell = new Map<string, number>();
  for (const p of products) {
    const sc = (p.sell_code ?? "").trim();
    if (!sc) continue;
    const prev = productBySell.get(sc);
    if (prev == null) {
      productBySell.set(sc, p.id);
      continue;
    }
    // Placeholder SKU=sell_code o‘rniga haqiqiy SKU ni afzal ko‘rish
    if (p.sku !== sc || (p.name && p.name !== sc)) productBySell.set(sc, p.id);
  }

  const agents = await prisma.user.findMany({
    where: { tenant_id: TENANT, code: { startsWith: "PMAND" } },
    select: { id: true, code: true, name: true }
  });
  const agentByCode = new Map(agents.map((a) => [a.code!.trim().toUpperCase(), a.id]));

  const links = await prisma.slotUserLink.findMany({
    where: { tenant_id: TENANT, ended_at: null, user: { code: { startsWith: "PMAND" } } },
    select: { user_id: true, slot_id: true, slot: { select: { direction_id: true, deleted_at: true } } }
  });
  const slotByUser = new Map<number, { slotId: number; directionId: number | null }>();
  for (const l of links) {
    if (l.slot.deleted_at) continue;
    if (!slotByUser.has(l.user_id)) {
      slotByUser.set(l.user_id, {
        slotId: l.slot_id,
        directionId: l.slot.direction_id ?? POMPI_DIRECTION_ID
      });
    }
  }

  const expUsers = await prisma.user.findMany({
    where: { tenant_id: TENANT, branch: { contains: "Andij", mode: "insensitive" } },
    select: { id: true, name: true, code: true, role: true, is_active: true }
  });
  // DEL-* / oddiy ekspeditorlarni SD-* dublikatidan oldin
  const rankedExp = [...expUsers].sort((a, b) => {
    const sa = a.code?.startsWith("DEL-") ? 0 : a.code?.startsWith("SD-") ? 2 : 1;
    const sb = b.code?.startsWith("DEL-") ? 0 : b.code?.startsWith("SD-") ? 2 : 1;
    return sa - sb;
  });
  const expByName = buildExpeditorNameToUserId(rankedExp);

  const existingOrders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, number: { startsWith: "d0_" } },
    select: { id: true, number: true }
  });
  const orderIdByNumber = new Map(existingOrders.map((o) => [o.number, o.id]));

  const orderRows: Prisma.OrderCreateManyInput[] = [];
  const pendingItems: Array<{ number: string; lines: DetailOrderAgg["lines"] }> = [];

  for (const o of orders.values()) {
    const already = orderIdByNumber.has(o.number);
    if (already) {
      stats.ordersSkippedExisting += 1;
      pendingItems.push({ number: o.number, lines: o.lines });
      if (isConsignmentPriceType(o.priceTypeKey)) stats.consignmentOrders += 1;
      continue;
    }
    const clientId =
      clientByCode.get(o.clientCodeRaw) ?? clientByCode.get(o.clientBare) ?? null;
    if (!clientId) {
      stats.ordersSkippedNoClient += 1;
      continue;
    }
    const agentId = o.agentCode
      ? agentByCode.get(o.agentCode.trim().toUpperCase()) ?? null
      : null;
    if (o.agentCode && !agentId) stats.missingAgents += 1;
    const slot = agentId ? slotByUser.get(agentId) : undefined;
    const expName = primaryExcelExpeditorName(o.expeditorName).toLowerCase();
    const expeditorId = expName ? expByName.get(expName) ?? null : null;
    if (expName && !expeditorId) stats.missingExpeditors += 1;

    const cons = isConsignmentPriceType(o.priceTypeKey);
    if (cons) stats.consignmentOrders += 1;
    const comment =
      o.comment ||
      (cons ? "Qarzdorlik 2025" : null) ||
      (/qarzdorlik/i.test(o.payMethodRaw) ? "Qarzdorlik 2025" : null);

    const bonusQtySum = o.lines
      .filter((l) => l.isBonus)
      .reduce((s, l) => s + l.qty, 0);
    orderRows.push({
      tenant_id: TENANT,
      number: o.number.slice(0, 64),
      client_id: clientId,
      agent_id: agentId,
      expeditor_user_id: expeditorId,
      warehouse_id: wh.id,
      order_type: o.orderType,
      status: o.status,
      total_sum: round2(o.totalSum),
      bonus_sum: round2(bonusQtySum),
      comment,
      created_at: o.createdAt,
      consignment_due_date: monthEndDue(o.createdAt),
      payment_method_ref: paymentMethodRefForPriceType(o.priceTypeKey),
      price_type: o.priceTypeKey.slice(0, 128),
      is_consignment: cons,
      work_slot_id: slot?.slotId ?? null,
      trade_direction_id: slot?.directionId ?? POMPI_DIRECTION_ID
    });
    pendingItems.push({ number: o.number, lines: o.lines });
  }

  if (!dry && orderRows.length) {
    for (let i = 0; i < orderRows.length; i += 250) {
      const res = await prisma.order.createMany({
        data: orderRows.slice(i, i + 250),
        skipDuplicates: true
      });
      stats.ordersCreated += res.count;
    }
  } else if (dry) {
    stats.ordersCreated = orderRows.length;
  }

  // Yangi + mavjud bo‘sh zakazlar uchun qatorlar
  const allNums = [...new Set(pendingItems.map((p) => p.number))];
  if (!dry && allNums.length) {
    for (let i = 0; i < allNums.length; i += 500) {
      const chunk = allNums.slice(i, i + 500);
      const rows = await prisma.order.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id, number: { in: chunk } },
        select: { id: true, number: true }
      });
      for (const r of rows) orderIdByNumber.set(r.number, r.id);
    }

    const allOrderIds = [...orderIdByNumber.values()];
    const withItems = new Set<number>();
    for (let i = 0; i < allOrderIds.length; i += 1000) {
      const chunk = allOrderIds.slice(i, i + 1000);
      const rows = await prisma.orderItem.findMany({
        where: { order_id: { in: chunk } },
        distinct: ["order_id"],
        select: { order_id: true }
      });
      for (const r of rows) withItems.add(r.order_id);
    }

    const itemRows: Prisma.OrderItemCreateManyInput[] = [];
    for (const pend of pendingItems) {
      const oid = orderIdByNumber.get(pend.number);
      if (!oid || withItems.has(oid)) continue;
      for (const line of pend.lines) {
        if (!line.productSellCode || line.qty === 0) continue;
        const pid = productBySell.get(line.productSellCode);
        if (!pid) {
          stats.missingProducts += 1;
          continue;
        }
        const price = line.isBonus
          ? 0
          : line.qty !== 0
            ? round2(line.sum / line.qty)
            : 0;
        itemRows.push({
          order_id: oid,
          product_id: pid,
          qty: line.qty,
          price,
          total: round2(line.sum),
          is_bonus: line.isBonus
        });
        if (line.isBonus) stats.bonusLines += 1;
        else stats.orderLines += 1;
      }
    }
    for (let i = 0; i < itemRows.length; i += 800) {
      await prisma.orderItem.createMany({
        data: itemRows.slice(i, i + 800),
        skipDuplicates: true
      });
    }
  } else if (dry) {
    for (const pend of pendingItems) {
      for (const line of pend.lines) {
        if (!line.productSellCode || line.qty === 0) continue;
        if (!productBySell.has(line.productSellCode)) {
          stats.missingProducts += 1;
          continue;
        }
        if (line.isBonus) stats.bonusLines += 1;
        else stats.orderLines += 1;
      }
    }
  }

  const existingPays = await prisma.payment.findMany({
    where: { tenant_id: TENANT, cash_desk_id: cash.id, number: { not: null } },
    select: { id: true, number: true, paid_at: true }
  });
  const payByNumber = new Map(
    existingPays
      .filter((p) => p.number)
      .map((p) => [p.number as string, p] as const)
  );

  const payRows: Prisma.PaymentCreateManyInput[] = [];
  const timestampFixes: Array<{ id: number; at: Date }> = [];
  for (const p of payments) {
    if (!(p.amount > 0)) {
      stats.paymentsSkippedNoAmount += 1;
      continue;
    }
    const at = p.paidAt ?? new Date();
    const existing = payByNumber.get(p.number);
    if (existing) {
      stats.paymentsSkippedExisting += 1;
      const prev = existing.paid_at?.getTime() ?? 0;
      if (Math.abs(prev - at.getTime()) > 1000) {
        timestampFixes.push({ id: existing.id, at });
      }
      continue;
    }
    const clientId =
      clientByCode.get(p.clientCodeRaw) ?? clientByCode.get(p.clientBare) ?? null;
    if (!clientId) {
      stats.paymentsSkippedNoClient += 1;
      continue;
    }
    const orderId = p.orderNumber ? orderIdByNumber.get(p.orderNumber) ?? null : null;
    if (orderId) stats.orderIdLinked += 1;
    const agentId = p.agentCode
      ? agentByCode.get(p.agentCode.trim().toUpperCase()) ?? null
      : null;
    const expName = primaryExcelExpeditorName(p.expeditorName).toLowerCase();
    const expeditorId = expName ? expByName.get(expName) ?? null : null;
    const isShelfReturn = /возврат\s*с\s*полки/i.test(p.tip);
    payRows.push({
      tenant_id: TENANT,
      number: p.number.slice(0, 64),
      client_id: clientId,
      order_id: orderId,
      amount: p.amount,
      payment_type: p.paymentType.slice(0, 64),
      note: isShelfReturn ? "Возврат с полки" : p.comment || null,
      cash_desk_id: cash.id,
      workflow_status: "confirmed",
      paid_at: at,
      confirmed_at: at,
      received_at: at,
      created_at: at,
      entry_kind: "payment",
      ledger_agent_id: agentId,
      expeditor_user_id: expeditorId,
      trade_direction_id: POMPI_DIRECTION_ID,
      source_created_by: p.expeditorName ? p.expeditorName.slice(0, 200) : null
    });
    payByNumber.set(p.number, { id: -1, number: p.number, paid_at: at });
  }

  if (!dry && payRows.length) {
    for (let i = 0; i < payRows.length; i += 400) {
      const res = await prisma.payment.createMany({
        data: payRows.slice(i, i + 400),
        skipDuplicates: true
      });
      stats.paymentsCreated += res.count;
    }
  } else if (dry) {
    stats.paymentsCreated = payRows.length;
  }

  if (!dry && timestampFixes.length) {
    for (let i = 0; i < timestampFixes.length; i += 500) {
      const chunk = timestampFixes.slice(i, i + 500);
      const ids = chunk.map((f) => f.id);
      const ats = chunk.map((f) => f.at);
      await prisma.$executeRaw`
        UPDATE client_payments AS p
        SET
          paid_at = m.at,
          created_at = m.at,
          confirmed_at = m.at,
          received_at = m.at
        FROM unnest(${ids}::int[], ${ats}::timestamptz[]) AS m(id, at)
        WHERE p.id = m.id AND p.tenant_id = ${TENANT}
      `;
      stats.paymentsTimestampsRepaired += chunk.length;
    }
  } else if (dry) {
    stats.paymentsTimestampsRepaired = timestampFixes.length;
  }

  return stats;
}
