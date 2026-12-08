/** SalesDoc diler → lokal aksit. --staff: Andijon/Namangan/Qoqon/Fargona. */
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { applyClientDebtFile } from "./lib/salesdoc-client-debt";
import { loadSalesDoc, sdOrderNumber, sdPriceTypeName } from "./lib/salesdoc-andijon-load";
import { salesDocMarkedOrderPrefix, salesDocProductLabel } from "./lib/salesdoc-andijon-dates";
import {
  matchSalesDocPaymentMethodId,
  resolveSalesDocPaymentTypeLabel,
  resolveSalesDocPriceTypePaymentOverride
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import { collapseOrderPriceTypeToNaxtOrQarzdorlik } from "./lib/salesdoc-payment-standard3.pure";
import { salesDocCanonicalClientRegion } from "../src/modules/payments/salesdoc-branch-region.pure";
import { applySalesDocPriceCatalog, loadSalesDocPaymentMethods } from "./lib/salesdoc-price-catalog";
import {
  applyCardBalances,
  ensureClientsFromCardBalances,
  openActiveStaff,
  syncClientOblastTerritory
} from "./lib/salesdoc-marked-extra";
import { syncSalesDocClientAgents } from "./lib/salesdoc-client-agent-sync";
import { salesDocInstant, salesDocMonthEnd } from "./lib/salesdoc-andijon-time";
import { resolveSalesDocPaymentCreatorFields } from "../src/modules/payments/salesdoc-payment-creator.pure";
import {
  buildSalesDocNameBySdId,
  buildSalesDocUserIdBySdId
} from "./lib/salesdoc-marked-pay-maps";
import {
  buildSalesDocAgentExpeditorMaps,
  majoritySalesDocStaffIds
} from "../src/modules/payments/salesdoc-staff-user-maps.pure";
import { buildMarkedOrderAggregates, isMarkedFullReturn } from "./lib/salesdoc-marked-order-agg";

const TENANT = 1;
const STAFF_DEALERS = new Set(["1", "2", "5", "6"]);

function documentDay(o: { dateDeliver: string; dateLoad: string; date: string }): string {
  for (const raw of [o.dateDeliver, o.dateLoad, o.date]) {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}/.test(raw)) continue;
    const dt = salesDocInstant(raw.slice(0, 10));
    if (!Number.isNaN(dt.getTime())) return raw.slice(0, 10);
  }
  return "2025-01-01";
}

function warehouseCode(dealerId: string): string {
  if (dealerId === "1") return "001";
  return `f${dealerId}-WH`;
}

async function main() {
  const root = process.argv[2];
  const branch = process.argv[3];
  const dealerId = process.argv[4];
  const withStaff = process.argv.includes("--staff");
  if (!root || !branch || !dealerId) throw new Error("papka, filial, dilerId kerak");
  if (withStaff && !STAFF_DEALERS.has(dealerId)) {
    throw new Error("xodim faqat Andijon, Namangan, Qoqon, Fargona");
  }
  const orderPrefix = salesDocMarkedOrderPrefix(dealerId);
  if (orderPrefix) process.env.SALESDOC_ORDER_PREFIX = orderPrefix;
  else delete process.env.SALESDOC_ORDER_PREFIX;

  const tenant = await prisma.tenant.findUnique({ where: { id: TENANT }, select: { slug: true } });
  if (tenant?.slug !== "aksit" && tenant?.slug !== "test1") throw new Error("tenant 1 aksit emas");

  const data = loadSalesDoc(root, branch);
  const whCode = warehouseCode(dealerId);
  let wh = await prisma.warehouse.findFirst({ where: { tenant_id: TENANT, code: whCode } });
  if (!wh) {
    const branchKey = branch.toLowerCase().replace(/[''`ʻʼ‘’]/g, "");
    const candidates = await prisma.warehouse.findMany({
      where: { tenant_id: TENANT },
      select: { id: true, code: true, name: true }
    });
    const hit = candidates.find(
      (w) => (w.name || "").toLowerCase().replace(/[''`ʻʼ‘’]/g, "") === branchKey
    );
    if (hit) {
      wh = await prisma.warehouse.update({
        where: { id: hit.id },
        data: { code: hit.code || whCode, name: branch }
      });
    }
  }
  if (!wh) {
    wh = await prisma.warehouse.create({
      data: { tenant_id: TENANT, code: whCode, name: branch, type: "store" }
    });
  }
  let desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: `${branch} Kassa` }
  });
  if (!desk) {
    desk = await prisma.cashDesk.create({
      data: { tenant_id: TENANT, code: `f${dealerId}-K`.slice(0, 20), name: `${branch} Kassa` }
    });
  }

  const codes = [...new Set(data.clients.map((c) => c.id.slice(0, 32)).filter(Boolean))];
  const haveClients = await prisma.client.findMany({
    where: { tenant_id: TENANT, client_code: { in: codes } },
    select: { id: true, client_code: true, warehouse_id: true }
  });
  const clientId = new Map<string, number>();
  for (const c of haveClients) if (c.client_code && !clientId.has(c.client_code)) clientId.set(c.client_code, c.id);
  const oblast = salesDocCanonicalClientRegion(dealerId, branch);
  const fresh: Prisma.ClientCreateManyInput[] = [];
  for (const c of data.clients) {
    const code = c.id.slice(0, 32);
    if (!code || clientId.has(code)) continue;
    clientId.set(code, 0);
    const territory = (c.territory || c.region || "").slice(0, 120) || null;
    fresh.push({
      tenant_id: TENANT,
      client_code: code,
      name: c.name.slice(0, 300),
      legal_name: c.firm || null,
      phone: c.phone || null,
      region: oblast,
      district: territory,
      address: c.address || null,
      is_active: c.active,
      inn: c.inn || null,
      warehouse_id: wh.id,
      cash_desk_id: desk.id
    });
  }
  for (let i = 0; i < fresh.length; i += 400) {
    await prisma.client.createMany({ data: fresh.slice(i, i + 400), skipDuplicates: true });
  }
  const clientRows = await prisma.client.findMany({
    where: { tenant_id: TENANT, client_code: { in: codes } },
    select: { id: true, client_code: true, warehouse_id: true }
  });
  clientId.clear();
  for (const c of clientRows) if (c.client_code && !clientId.has(c.client_code)) clientId.set(c.client_code, c.id);
  const rehome = clientRows.filter((c) => c.warehouse_id == null).map((c) => c.id);
  for (let i = 0; i < rehome.length; i += 400) {
    await prisma.client.updateMany({
      where: { id: { in: rehome.slice(i, i + 400) } },
      data: { warehouse_id: wh.id, cash_desk_id: desk.id, region: oblast }
    });
  }
  await syncClientOblastTerritory(prisma, clientId, data.clients, oblast, wh.id, desk.id);

  const balanceOnlyClients = await ensureClientsFromCardBalances(
    prisma,
    root,
    clientId,
    wh.id,
    desk.id,
    oblast
  );

  const staff = withStaff ? await openActiveStaff(prisma, branch, wh.id, desk.id, data) : { users: 0, slots: 0 };
  const clientAgents = await syncSalesDocClientAgents(prisma, data.clients, clientId, wh.id);

  const priceTypes = await applySalesDocPriceCatalog(prisma, data.priceTypes);
  const payMethods = await loadSalesDocPaymentMethods(prisma);
  const defaultPayId =
    matchSalesDocPaymentMethodId("Naxt", payMethods) ??
    String(priceTypes.defaultPayId ?? "pm-naxt");

  const products = await prisma.product.findMany({
    where: { tenant_id: TENANT, sell_code: { not: null } },
    select: { id: true, sell_code: true }
  });
  const productBySd = new Map(products.map((p) => [p.sell_code as string, p.id]));
  const missing = new Set<string>();
  for (const line of data.lines) if (line.productId && !productBySd.has(line.productId)) missing.add(line.productId);
  for (const r of data.returns) if (r.productId && !productBySd.has(r.productId)) missing.add(r.productId);
  if (missing.size) {
    await prisma.product.createMany({
      data: [...missing].map((code) => ({
        tenant_id: TENANT,
        sku: code.slice(0, 64),
        name: salesDocProductLabel(code, data.products.find((p) => p.id === code)?.name),
        sell_code: code.slice(0, 64),
        is_active: true
      })),
      skipDuplicates: true
    });
    const added = await prisma.product.findMany({
      where: { tenant_id: TENANT, sell_code: { in: [...missing] } },
      select: { id: true, sell_code: true }
    });
    for (const p of added) if (p.sell_code) productBySd.set(p.sell_code, p.id);
  }

  const { orders, defectSum } = buildMarkedOrderAggregates(data, dealerId);

  const numbers = [...orders.keys()].map((id) => sdOrderNumber(id));
  const existing = new Set<string>();
  for (let i = 0; i < numbers.length; i += 2000) {
    const rows = await prisma.order.findMany({
      where: { tenant_id: TENANT, number: { in: numbers.slice(i, i + 2000) } },
      select: { number: true }
    });
    for (const row of rows) existing.add(row.number);
  }
  const dbUsersForStaff = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, role: true, branch: true, name: true }
  });
  const staffMaps = buildSalesDocAgentExpeditorMaps(dbUsersForStaff, branch);
  const orderRows: Prisma.OrderCreateManyInput[] = [];
  for (const [sdId, o] of orders) {
    const number = sdOrderNumber(sdId);
    if (existing.has(number)) continue;
    const cid = clientId.get(o.clientId.slice(0, 32));
    if (!cid || o.sum === 0) continue;
    const day = documentDay(o);
    const isReturn = o.forceReturn || isMarkedFullReturn(defectSum, sdId, o.sum);
    const staffIds = majoritySalesDocStaffIds(o.staffLines);
    const agentId = staffIds.agentSdId ? staffMaps.agentBySdId.get(staffIds.agentSdId) ?? null : null;
    const expeditorUserId = staffIds.expSdId
      ? staffMaps.expeditorBySdId.get(staffIds.expSdId) ?? null
      : null;
    const priceType = o.priceTypeId ? sdPriceTypeName(o.priceTypeId) : null;
    const payOverride =
      resolveSalesDocPriceTypePaymentOverride(o.priceTypeId) ??
      resolveSalesDocPriceTypePaymentOverride(priceType);
    const tipRaw = payOverride?.priceTypeName ?? priceType;
    const tipName =
      collapseOrderPriceTypeToNaxtOrQarzdorlik(tipRaw) ??
      collapseOrderPriceTypeToNaxtOrQarzdorlik(o.priceTypeId) ?? "Naxt";
    const isDebt = tipName === "Qarzdorlik 2025";
    const payRef = isDebt
      ? (payOverride?.paymentMethodId ??
        matchSalesDocPaymentMethodId("Перечисление", payMethods) ?? defaultPayId)
      : (matchSalesDocPaymentMethodId("Naxt", payMethods) ?? defaultPayId);
    orderRows.push({
      tenant_id: TENANT,
      number,
      client_id: cid,
      warehouse_id: wh.id,
      order_type: isReturn ? "return" : "order",
      status: "delivered",
      total_sum: Math.round(o.sum * 100) / 100,
      comment:
        payOverride?.comment ?? (o.comment || (isReturn ? "Возврат с полки" : null)),
      created_at: salesDocInstant(day),
      consignment_due_date: salesDocMonthEnd(day),
      is_consignment: isDebt,
      payment_method_ref: payRef,
      price_type: tipName,
      agent_id: agentId,
      expeditor_user_id: expeditorUserId
    });
  }
  let ordersInserted = 0;
  for (let i = 0; i < orderRows.length; i += 300) {
    ordersInserted += (await prisma.order.createMany({ data: orderRows.slice(i, i + 300) })).count;
  }
  const saved = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, number: { in: numbers } },
    select: { id: true, number: true }
  });
  const orderPk = new Map(saved.map((o) => [o.number, o.id]));
  const haveItems = new Set(
    (
      await prisma.orderItem.findMany({
        where: { order_id: { in: saved.map((o) => o.id) } },
        distinct: ["order_id"],
        select: { order_id: true }
      })
    ).map((r) => r.order_id)
  );
  const items: Prisma.OrderItemCreateManyInput[] = [];
  for (const [sdId, o] of orders) {
    const oid = orderPk.get(sdOrderNumber(sdId));
    if (!oid || haveItems.has(oid)) continue;
    for (const line of o.lines) {
      const pid = productBySd.get(line.productId);
      if (!pid || !line.qty) continue;
      items.push({
        order_id: oid,
        product_id: pid,
        qty: line.qty,
        price: Math.round((line.sum / line.qty) * 100) / 100,
        total: Math.round(line.sum * 100) / 100
      });
    }
  }
  let lines = 0;
  for (let i = 0; i < items.length; i += 800) {
    lines += (await prisma.orderItem.createMany({ data: items.slice(i, i + 800) })).count;
  }

  const payNumbers = data.cash.map((c) => sdOrderNumber(c.id));
  const usedPay = new Set<string>();
  for (let i = 0; i < payNumbers.length; i += 2000) {
    const rows = await prisma.payment.findMany({
      where: { tenant_id: TENANT, number: { in: payNumbers.slice(i, i + 2000) } },
      select: { number: true }
    });
    for (const row of rows) if (row.number) usedPay.add(row.number);
  }
  const nameBySdId = buildSalesDocNameBySdId(data.staff);
  const dbUsers = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true }
  });
  const userIdBySdId = buildSalesDocUserIdBySdId(dbUsers, branch);
  for (const [sd, id] of staffMaps.agentBySdId) userIdBySdId.set(sd, id);
  const pays: Prisma.PaymentCreateManyInput[] = [];
  for (const c of data.cash) {
    const number = sdOrderNumber(c.id);
    const cid = clientId.get(c.clientId.slice(0, 32));
    if (!cid || c.sum <= 0 || usedPay.has(number)) continue;
    usedPay.add(number);
    const creator = resolveSalesDocPaymentCreatorFields({
      createBySdId: c.userId,
      agentSdId: c.agentId,
      nameBySdId,
      userIdBySdId
    });
    const agentKey = (c.agentId ?? "").trim().toLowerCase();
    const ledgerAgent =
      (agentKey ? staffMaps.agentBySdId.get(agentKey) : null) ?? creator.ledger_agent_id;
    const paymentType =
      resolveSalesDocPaymentTypeLabel(c.currency) ??
      resolveSalesDocPaymentTypeLabel(c.kind) ??
      "Naxt";
    const note =
      paymentType === "Перечисление" ? "Qarzdorlik 2025" : c.comment || null;
    pays.push({
      tenant_id: TENANT,
      number,
      client_id: cid,
      amount: Math.round(c.sum * 100) / 100,
      payment_type: paymentType,
      note,
      cash_desk_id: desk.id,
      order_id: c.orderId && c.orderId !== "0" ? orderPk.get(sdOrderNumber(c.orderId)) ?? null : null,
      paid_at: salesDocInstant(c.date),
      workflow_status: "confirmed",
      entry_kind: "payment",
      source_created_by: creator.source_created_by,
      created_by_user_id: creator.created_by_user_id,
      ledger_agent_id: ledgerAgent
    });
  }
  let payments = 0;
  for (let i = 0; i < pays.length; i += 400) {
    payments += (await prisma.payment.createMany({ data: pays.slice(i, i + 400) })).count;
  }

  let returnsTyped = 0;
  const returnNumbers = [...orders.entries()]
    .filter(([id, o]) => o.forceReturn || isMarkedFullReturn(defectSum, id, o.sum))
    .map(([id]) => sdOrderNumber(id));
  for (let i = 0; i < returnNumbers.length; i += 2000) {
    const res = await prisma.order.updateMany({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        number: { in: returnNumbers.slice(i, i + 2000) },
        order_type: "order"
      },
      data: { order_type: "return", comment: "Возврат с полки" }
    });
    returnsTyped += res.count;
  }

  const debts = await applyClientDebtFile(prisma, root, wh.id);
  const cardBalances = await applyCardBalances(prisma, root, clientId);

  console.log(
    JSON.stringify(
      {
        branch,
        dealerId,
        warehouse: wh.name,
        clients: fresh.length,
        balanceOnlyClients,
        orders: ordersInserted,
        lines,
        payments,
        returnsTyped,
        debts,
        cardBalances,
        priceTypes,
        staff,
        clientAgents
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
