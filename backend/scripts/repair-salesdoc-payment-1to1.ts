/**
 * Andijon/Namangan/Qoqon: SD currency/tip → to‘lov usuli 1:1.
 * Faqat Qarzdorlik 2025 → Перечисление + konsignatsiya (oldingi qoida).
 *
 * npx tsx scripts/repair-salesdoc-payment-1to1.ts [pullRoot=D:/salesdoc-pull-zip]
 */
import { prisma } from "../src/config/database";
import { loadSalesDoc, sdOrderNumber } from "./lib/salesdoc-andijon-load";
import { salesDocMarkedOrderPrefix } from "./lib/salesdoc-andijon-dates";
import { applySalesDocPriceCatalog, loadSalesDocPaymentMethods } from "./lib/salesdoc-price-catalog";
import {
  matchSalesDocPaymentMethodId,
  resolveSalesDocPaymentTypeLabel,
  resolveSalesDocPriceTypePaymentOverride,
  SALESDOC_PERECHISLENIYE_PAYMENT_ID
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import type { SdPriceType } from "./lib/salesdoc-andijon-load";

const TENANT = 1;
const BRANCHES: ReadonlyArray<{ folder: string; name: string; dealerId: string; wh: string }> = [
  { folder: "andijon", name: "Andijon", dealerId: "1", wh: "001" },
  { folder: "namangan", name: "Namangan", dealerId: "2", wh: "f2-WH" },
  { folder: "qoqon", name: "Qoqon", dealerId: "5", wh: "f5-WH" }
];

async function main() {
  const pullRoot = (process.argv[2] || "D:/salesdoc-pull-zip").replace(/\\/g, "/");
  const allPriceTypes: SdPriceType[] = [];
  const cashByNumber = new Map<string, string>(); // payment number → currency

  for (const b of BRANCHES) {
    const root = `${pullRoot}/${b.folder}`;
    const prefix = salesDocMarkedOrderPrefix(b.dealerId);
    if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
    else delete process.env.SALESDOC_ORDER_PREFIX;
    const data = loadSalesDoc(root, b.name);
    allPriceTypes.push(...data.priceTypes);
    for (const c of data.cash) {
      const num = sdOrderNumber(c.id);
      if (num && c.currency) cashByNumber.set(num, c.currency);
    }
  }
  delete process.env.SALESDOC_ORDER_PREFIX;

  // unique price types by id
  const byId = new Map<string, SdPriceType>();
  for (const pt of allPriceTypes) if (pt.id && !byId.has(pt.id)) byId.set(pt.id, pt);
  const catalog = await applySalesDocPriceCatalog(prisma, [...byId.values()]);
  const methods = await loadSalesDocPaymentMethods(prisma);
  const defaultPayId =
    matchSalesDocPaymentMethodId("Naxt", methods) ?? String(catalog.defaultPayId ?? "pm-naxt");

  // 1) To‘lovlar: currency → payment_type
  let payUpdated = 0;
  const payNumbers = [...cashByNumber.keys()];
  for (let i = 0; i < payNumbers.length; i += 400) {
    const chunk = payNumbers.slice(i, i + 400);
    const rows = await prisma.payment.findMany({
      where: { tenant_id: TENANT, number: { in: chunk } },
      select: { id: true, number: true, payment_type: true, note: true }
    });
    for (const row of rows) {
      if (!row.number) continue;
      const currency = cashByNumber.get(row.number);
      const next =
        resolveSalesDocPaymentTypeLabel(currency) ??
        resolveSalesDocPaymentTypeLabel(row.payment_type) ??
        "Naxt";
      const note =
        next === "Перечисление"
          ? "Qarzdorlik 2025"
          : row.note === "Qarzdorlik 2025" && next !== "Перечисление"
            ? null
            : row.note;
      if (row.payment_type === next && row.note === note) continue;
      await prisma.payment.update({
        where: { id: row.id },
        data: { payment_type: next, note }
      });
      payUpdated += 1;
    }
  }

  // 2) Zakazlar: price_type → payment_method_ref (Qarzdorlik alohida)
  const warehouses = await prisma.warehouse.findMany({
    where: { tenant_id: TENANT, code: { in: BRANCHES.map((b) => b.wh) } },
    select: { id: true, code: true }
  });
  const orderSummary: Array<Record<string, unknown>> = [];
  for (const wh of warehouses) {
    const groups = await prisma.order.groupBy({
      by: ["price_type"],
      where: { tenant_id: TENANT, warehouse_id: wh.id },
      _count: true
    });
    let updated = 0;
    for (const g of groups) {
      const tip = g.price_type ?? "";
      const override = resolveSalesDocPriceTypePaymentOverride(tip);
      const label =
        override?.paymentMethodName ??
        resolveSalesDocPaymentTypeLabel(tip) ??
        "Naxt";
      const payRef =
        override?.paymentMethodId ??
        matchSalesDocPaymentMethodId(label, methods) ??
        defaultPayId;
      const data: {
        payment_method_ref: string;
        is_consignment?: boolean;
        comment?: string;
        price_type?: string;
      } = { payment_method_ref: payRef };
      if (override) {
        data.is_consignment = true;
        data.comment = override.comment;
        data.price_type = override.priceTypeName;
      } else {
        data.is_consignment = false;
      }
      const res = await prisma.order.updateMany({
        where: {
          tenant_id: TENANT,
          warehouse_id: wh.id,
          price_type: g.price_type
        },
        data
      });
      updated += res.count;
    }
    // Qarzdorlik kafolat
    await prisma.order.updateMany({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        OR: [{ price_type: "Qarzdorlik 2025" }, { price_type: "d0_2" }]
      },
      data: {
        price_type: "Qarzdorlik 2025",
        payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
        is_consignment: true,
        comment: "Qarzdorlik 2025"
      }
    });
    orderSummary.push({ code: wh.code, groups: groups.length, updated });
  }

  // 3) Hali SD cashda yo‘q eski kind nomlari — Naxt
  const junk = await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      payment_type: { in: ["Оплата", "Возврат с полки", "Приход", "Наличные"] }
    },
    data: { payment_type: "Naxt" }
  });

  const byType = await prisma.payment.groupBy({
    by: ["payment_type"],
    where: { tenant_id: TENANT, workflow_status: "confirmed", deleted_at: null },
    _count: true,
    _sum: { amount: true }
  });

  console.log(
    JSON.stringify(
      {
        catalog,
        cashRows: cashByNumber.size,
        payUpdated,
        junkToNaxt: junk.count,
        orders: orderSummary,
        paymentTypes: byType.map((r) => ({
          type: r.payment_type,
          n: r._count,
          sum: r._sum.amount
        })),
        methods: methods.map((m) => ({ id: m.id, name: m.name, active: m.active }))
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
  .finally(async () => {
    await prisma.$disconnect();
  });
