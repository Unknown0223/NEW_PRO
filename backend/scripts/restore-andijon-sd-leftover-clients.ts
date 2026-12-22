/**
 * SalesDoctor solishtirishda qolib ketgan Andijon mijozlarini arxiv JSON dan
 * SA ga to‘liq qaytarish (metadata + yetishmagan zakaz/to‘lov + balans).
 *
 * npx tsx scripts/restore-andijon-sd-leftover-clients.ts [json] [--apply] [--allow-prod]
 * Prod: --allow-prod + ANDIJON_PROD_APPLY=1
 */
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { planAndijonLeftoverRestore } from "./lib/salesdoc-andijon-leftover-restore.pure";
import {
  assertAndijonLeftoverDbTarget,
  leftoverClientPrismaPatch,
  mapLeftoverArchiveClient,
  mapLeftoverArchiveOrder,
  mapLeftoverArchivePayment
} from "./lib/salesdoc-andijon-leftover-restore-map";
import { collapseOrderPriceTypeToNaxtOrQarzdorlik } from "./lib/salesdoc-payment-standard3.pure";

const TENANT = 1;
const POMPI = 1;
const ANDIJON_WH = "001";
const NOTE_TAG = "sd-leftover-restore-2026-12-08";

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  const target = assertAndijonLeftoverDbTarget(allowProd);
  const file =
    args.find((a) => a.endsWith(".json")) ??
    path.resolve(process.cwd(), "../tmp/leftover-andijon-full.json");
  if (!fs.existsSync(file)) throw new Error(`json topilmadi: ${file}`);

  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Record<
    string,
    unknown
  >;
  const archiveClients = (Array.isArray(raw.clients) ? raw.clients : []).map(
    (r) => mapLeftoverArchiveClient(r as Record<string, unknown>)
  );
  const archiveOrders = (Array.isArray(raw.orders) ? raw.orders : []).map(
    (r) => mapLeftoverArchiveOrder(r as Record<string, unknown>)
  );
  const archivePayments = (
    Array.isArray(raw.payments) ? raw.payments : []
  ).map((r) => mapLeftoverArchivePayment(r as Record<string, unknown>));
  const codes = archiveClients.map((c) => c.clientCode);

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: ANDIJON_WH },
    select: { id: true }
  });
  if (!wh) throw new Error("Andijon ombor 001 topilmadi");

  const deskSample = await prisma.client.findFirst({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      cash_desk_id: { not: null }
    },
    select: { cash_desk_id: true }
  });
  const cashDeskId =
    deskSample?.cash_desk_id ??
    (
      await prisma.cashDesk.findFirst({
        where: { tenant_id: TENANT },
        select: { id: true },
        orderBy: { id: "asc" }
      })
    )?.id ??
    null;

  const existing = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null,
      is_active: true
    },
    select: {
      id: true,
      client_code: true,
      name: true,
      warehouse_id: true,
      agent_id: true
    }
  });
  const balRows = await prisma.clientBalance.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: existing.map((c) => c.id) }
    },
    select: { client_id: true, balance: true }
  });
  const balById = new Map(
    balRows.map((b) => [b.client_id, Number(b.balance)])
  );
  const existingByCode = new Map(
    existing.map((c) => [
      c.client_code!,
      {
        id: c.id,
        clientCode: c.client_code!,
        name: c.name,
        warehouseId: c.warehouse_id,
        balance: balById.get(c.id) ?? null,
        agentId: c.agent_id
      }
    ])
  );

  const orderNums = [
    ...new Set(archiveOrders.map((o) => o.number).filter(Boolean))
  ];
  const payNums = [
    ...new Set(archivePayments.map((p) => p.number).filter(Boolean))
  ];
  const existingOrders = orderNums.length
    ? await prisma.order.findMany({
        where: { tenant_id: TENANT, number: { in: orderNums } },
        select: {
          number: true,
          client_id: true,
          client: { select: { client_code: true } }
        }
      })
    : [];
  const existingPays = payNums.length
    ? await prisma.payment.findMany({
        where: {
          tenant_id: TENANT,
          number: { in: payNums },
          deleted_at: null
        },
        select: { number: true }
      })
    : [];

  const plan = planAndijonLeftoverRestore({
    archiveClients,
    archiveOrders,
    archivePayments,
    existingByCode,
    andijonWarehouseId: wh.id,
    existingOrders: existingOrders.map((o) => ({
      number: o.number,
      clientId: o.client_id,
      clientCode: o.client?.client_code ?? null
    })),
    existingPaymentNumbers: new Set(
      existingPays.map((p) => p.number!).filter(Boolean)
    )
  });

  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT, is_active: true },
    select: { id: true, code: true }
  });
  const agentByCode = new Map(
    users.filter((u) => u.code).map((u) => [u.code!, u.id] as const)
  );
  const agentIdFor = (code: string | null | undefined) =>
    code ? agentByCode.get(code) ?? null : null;

  console.log(
    JSON.stringify(
      {
        target,
        apply,
        file,
        create: plan.createClients.map((c) => c.clientCode),
        update: plan.updateClients.map((u) => ({
          id: u.clientId,
          code: u.archive.clientCode,
          moveToAndijon: u.moveToAndijon,
          name: u.archive.name
        })),
        insert_orders: plan.insertOrders.map((o) => o.number),
        reattach_orders: plan.reattachOrders,
        insert_payments: plan.insertPayments.map((p) => p.number),
        balances: plan.upsertBalances
      },
      null,
      2
    )
  );

  if (!apply) return;

  const idByCode = new Map(
    [...existingByCode.entries()].map(([code, row]) => [code, row.id])
  );

  for (const c of plan.createClients) {
    const created = await prisma.client.create({
      data: {
        tenant_id: TENANT,
        client_code: c.clientCode,
        warehouse_id: wh.id,
        cash_desk_id: cashDeskId,
        ...leftoverClientPrismaPatch(c, agentIdFor(c.agentCode))
      },
      select: { id: true, client_code: true }
    });
    idByCode.set(created.client_code!, created.id);
  }

  for (const u of plan.updateClients) {
    await prisma.client.update({
      where: { id: u.clientId },
      data: {
        warehouse_id: wh.id,
        cash_desk_id: cashDeskId ?? undefined,
        ...leftoverClientPrismaPatch(
          u.archive,
          agentIdFor(u.archive.agentCode)
        )
      }
    });
    idByCode.set(u.archive.clientCode, u.clientId);
  }

  const skus = [
    ...new Set(
      plan.insertOrders.flatMap((o) => o.items.map((i) => i.sku)).filter(Boolean)
    )
  ];
  const products = skus.length
    ? await prisma.product.findMany({
        where: { tenant_id: TENANT, sku: { in: skus } },
        select: { id: true, sku: true }
      })
    : [];
  const productBySku = new Map(products.map((p) => [p.sku, p.id]));

  for (const r of plan.reattachOrders) {
    const toId = idByCode.get(r.toClientCode);
    if (!toId) throw new Error(`reattach client yo‘q: ${r.toClientCode}`);
    const agentCode = archiveClients.find(
      (c) => c.clientCode === r.toClientCode
    )?.agentCode;
    await prisma.order.updateMany({
      where: { tenant_id: TENANT, number: r.number, client_id: r.fromClientId },
      data: {
        client_id: toId,
        warehouse_id: wh.id,
        agent_id: agentIdFor(agentCode),
        trade_direction_id: POMPI
      }
    });
  }

  for (const o of plan.insertOrders) {
    const clientId = idByCode.get(o.clientCode);
    if (!clientId) throw new Error(`client yo‘q: ${o.clientCode}`);
    const tip =
      collapseOrderPriceTypeToNaxtOrQarzdorlik(o.priceType) ?? "Naxt";
    const agentCode = archiveClients.find(
      (c) => c.clientCode === o.clientCode
    )?.agentCode;
    const order = await prisma.order.create({
      data: {
        tenant_id: TENANT,
        client_id: clientId,
        warehouse_id: wh.id,
        number: o.number,
        order_type: o.orderType,
        status: o.status,
        total_sum: new Prisma.Decimal(o.totalSum.toFixed(2)),
        created_at: new Date(o.createdAt),
        comment: o.comment ?? `${NOTE_TAG}: archive order`,
        price_type: tip,
        payment_method_ref:
          tip === "Qarzdorlik 2025"
            ? o.paymentMethodRef
            : o.paymentMethodRef ?? "pm-naxt",
        is_consignment: tip === "Qarzdorlik 2025" || o.isConsignment,
        consignment_due_date: o.consignmentDueDate
          ? new Date(o.consignmentDueDate)
          : null,
        agent_id: agentIdFor(agentCode),
        trade_direction_id: POMPI
      },
      select: { id: true }
    });
    for (const it of o.items) {
      const productId = productBySku.get(it.sku);
      if (!productId) {
        throw new Error(`product sku topilmadi: ${it.sku} (${o.number})`);
      }
      await prisma.orderItem.create({
        data: {
          order_id: order.id,
          product_id: productId,
          qty: new Prisma.Decimal(it.qty.toFixed(3)),
          price: new Prisma.Decimal(it.price.toFixed(2)),
          total: new Prisma.Decimal(it.total.toFixed(2)),
          is_bonus: it.isBonus,
          exchange_line_kind: it.exchangeLineKind
        }
      });
    }
  }

  const orderIdByNumber = new Map<string, number>();
  if (plan.insertPayments.some((p) => p.orderNumber)) {
    const nums = [
      ...new Set(
        plan.insertPayments
          .map((p) => p.orderNumber)
          .filter((n): n is string => Boolean(n))
      )
    ];
    const rows = await prisma.order.findMany({
      where: { tenant_id: TENANT, number: { in: nums } },
      select: { id: true, number: true }
    });
    for (const r of rows) orderIdByNumber.set(r.number, r.id);
  }

  for (const p of plan.insertPayments) {
    const clientId = idByCode.get(p.clientCode);
    if (!clientId) throw new Error(`client yo‘q: ${p.clientCode}`);
    const agentCode = archiveClients.find(
      (c) => c.clientCode === p.clientCode
    )?.agentCode;
    const paidAt = p.paidAt ? new Date(p.paidAt) : new Date();
    await prisma.payment.create({
      data: {
        tenant_id: TENANT,
        client_id: clientId,
        number: p.number,
        entry_kind: p.entryKind,
        amount: new Prisma.Decimal(p.amount.toFixed(2)),
        payment_type: p.paymentType || "Naxt",
        note: p.note ?? `${NOTE_TAG}: archive payment`,
        workflow_status: p.workflowStatus || "confirmed",
        paid_at: paidAt,
        confirmed_at: p.confirmedAt ? new Date(p.confirmedAt) : paidAt,
        cash_desk_id: cashDeskId,
        order_id: p.orderNumber
          ? orderIdByNumber.get(p.orderNumber) ?? null
          : null,
        ledger_agent_id: agentIdFor(agentCode),
        trade_direction_id: POMPI,
        source_created_by: p.sourceCreatedBy ?? NOTE_TAG
      }
    });
  }

  for (const b of plan.upsertBalances) {
    const clientId = idByCode.get(b.clientCode);
    if (!clientId) continue;
    const bal = new Prisma.Decimal(b.balance.toFixed(2));
    await prisma.clientBalance.upsert({
      where: {
        tenant_id_client_id: { tenant_id: TENANT, client_id: clientId }
      },
      create: { tenant_id: TENANT, client_id: clientId, balance: bal },
      update: { balance: bal, updated_at: new Date() }
    });
  }

  console.log(JSON.stringify({ applied: true, clients: idByCode.size }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
