/**
 * Katalogni 3 ta usul + 4 tip/senaga qisqartirish.
 * To‘lov/zakazlar → Naxt; Qarzdorlik 2025 → Перечисление.
 * npx tsx scripts/repair-payment-methods-standard3.ts [--dry]
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import {
  collapseOrderPriceTypeToNaxtOrQarzdorlik,
  collapsePaymentMethodRefToStandard3,
  collapsePaymentTypeToStandard3,
  planDeactivateExtraPaymentMethods,
  STANDARD_PAYMENT_NAXT,
  STANDARD_PAYMENT_PERECHISLENIYE
} from "./lib/salesdoc-payment-standard3.pure";
import {
  planStandard4SalePriceTypes,
  STANDARD_SALE_PRICE_QARZDORLIK,
  STANDARD_SALE_PRICE_TYPE_NAMES
} from "./lib/salesdoc-price-type-standard4.pure";
import { SALESDOC_PERECHISLENIYE_PAYMENT_ID } from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import {
  invalidatePriceTypesCache,
  invalidateTenantSettingsCache
} from "../src/lib/redis-cache";

const prisma = new PrismaClient();
const TENANT = 1;
const DRY = process.argv.includes("--dry");

type RefBag = Record<string, unknown>;

function asRecord(v: unknown): RefBag {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as RefBag) : {};
}
function asList(v: unknown): RefBag[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as RefBag[]) : [];
}

async function main() {
  const tenant = await prisma.tenant.findUnique({
    where: { id: TENANT },
    select: { settings: true }
  });
  const settings = asRecord(tenant?.settings);
  const references = asRecord(settings.references);
  const methods = asList(references.payment_method_entries);

  const methodRows = methods.map((m) => ({
    id: String(m.id ?? ""),
    name: String(m.name ?? ""),
    active: m.active !== false,
    code: String(m.code ?? "")
  }));

  const naxt =
    methodRows.find((m) => m.active && m.name.trim().toLowerCase() === "naxt") ??
    methodRows.find((m) => m.name.trim().toLowerCase() === "naxt");
  if (!naxt?.id) throw new Error("Naxt to‘lov usuli topilmadi");

  const perechis =
    methodRows.find((m) => m.id === SALESDOC_PERECHISLENIYE_PAYMENT_ID) ??
    methodRows.find((m) => m.name.trim().toLowerCase() === "перечисление");
  if (!perechis?.id) throw new Error("Перечисление topilmadi");

  const deactivate = planDeactivateExtraPaymentMethods(methodRows);
  const collapseToNaxtIds = new Set<string>();
  for (const m of methodRows) {
    const n = m.name.trim().toLowerCase();
    if (
      n === "terminal" ||
      n === "naxt_b" ||
      n === "naxt b" ||
      n === "pereches" ||
      n === "консигнация" ||
      n === "наличные" ||
      n === "наличка" ||
      m.id === "pm-konsignatsiya" ||
      m.id === "pm-naxt-b" ||
      m.id === "pm-pereches" ||
      m.id === "pm-naxt" ||
      m.id === "pm-terminal"
    ) {
      collapseToNaxtIds.add(m.id);
    }
    if (m.code) collapseToNaxtIds.add(m.code);
  }
  // Kodlar
  for (const c of ["001", "002", "003", "004"]) collapseToNaxtIds.add(c);

  const payments = await prisma.payment.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, payment_type: true }
  });
  const payPlan = payments
    .map((p) => {
      const next = collapsePaymentTypeToStandard3(p.payment_type);
      if (!next || next === p.payment_type) return null;
      return { id: p.id, from: p.payment_type, to: next };
    })
    .filter(Boolean) as Array<{ id: number; from: string | null; to: string }>;

  const openings = await prisma.clientOpeningBalanceEntry.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, payment_type: true }
  });
  const openPlan = openings
    .map((p) => {
      const next = collapsePaymentTypeToStandard3(p.payment_type);
      if (!next || next === p.payment_type) return null;
      return { id: p.id, from: p.payment_type, to: next };
    })
    .filter(Boolean) as Array<{ id: number; from: string | null; to: string }>;

  const orderRefs = await prisma.order.findMany({
    where: { tenant_id: TENANT, payment_method_ref: { not: null } },
    select: { id: true, payment_method_ref: true }
  });
  const orderPlan = orderRefs
    .map((o) => {
      const next = collapsePaymentMethodRefToStandard3(o.payment_method_ref, {
        naxtId: naxt.id,
        perechisleniyeId: perechis.id,
        collapseToNaxtIds
      });
      if (!next || next === o.payment_method_ref) return null;
      return { id: o.id, from: o.payment_method_ref, to: next };
    })
    .filter(Boolean) as Array<{ id: number; from: string | null; to: string }>;

  const distinctPriceTypes = await prisma.$queryRaw<Array<{ price_type: string | null; n: number }>>`
    SELECT price_type, count(*)::int AS n
    FROM orders
    WHERE tenant_id = ${TENANT}
    GROUP BY price_type
  `;
  const priceTypePlan = distinctPriceTypes
    .map((row) => {
      const next = collapseOrderPriceTypeToNaxtOrQarzdorlik(row.price_type);
      const from = row.price_type;
      if (!next || next === (from ?? "").trim()) return null;
      return { from, to: next, n: row.n };
    })
    .filter(Boolean) as Array<{ from: string | null; to: string; n: number }>;

  // Tip/sena: faqat 4 ta sale + payment_method_id to‘g‘rilash
  const priceTypes = asList(references.price_type_entries);
  const terminalRow =
    methodRows.find((m) => m.active && m.name.trim().toLowerCase() === "terminal") ??
    methodRows.find((m) => m.name.trim().toLowerCase() === "terminal");
  const pricePlan = planStandard4SalePriceTypes(
    priceTypes.map((pt) => ({
      id: String(pt.id ?? ""),
      name: String(pt.name ?? ""),
      code: pt.code == null ? null : String(pt.code),
      kind: pt.kind == null ? "sale" : String(pt.kind),
      active: pt.active !== false,
      payment_method_id: pt.payment_method_id == null ? null : String(pt.payment_method_id)
    })),
    {
      naxtId: naxt.id,
      terminalId: terminalRow?.id ?? naxt.id,
      perechisleniyeId: perechis.id
    }
  );
  const priceById = new Map(priceTypes.map((pt) => [String(pt.id ?? ""), pt]));
  for (const id of pricePlan.deactivateIds) {
    const row = priceById.get(id);
    if (row) row.active = false;
  }
  for (const n of pricePlan.normalize) {
    const row = priceById.get(n.id);
    if (!row) continue;
    row.name = n.name;
    row.active = true;
    row.kind = "sale";
    if (n.payment_method_id) row.payment_method_id = n.payment_method_id;
    if (n.name === STANDARD_SALE_PRICE_QARZDORLIK) {
      row.comment = "Qarzdorlik 2025";
    }
  }
  const priceTypeRetarget = pricePlan.normalize.length;

  for (const d of deactivate) {
    const m = methods.find((x) => String(x.id) === d.id);
    if (m) m.active = false;
  }
  // Консигнация / Pereches / Naxt_B — EXTRA list; Terminal usuli katalogda qoladi
  for (const m of methods) {
    const n = String(m.name ?? "")
      .trim()
      .toLowerCase();
    if (n === "консигнация" || n === "pereches" || n === "naxt_b" || n === "наличные" || n === "наличка") {
      m.active = false;
    }
  }

  if (!DRY) {
    const groupBy = <T extends { from: string | null; to: string }>(rows: T[]) => {
      const m = new Map<string, { from: string | null; to: string; ids: number[] }>();
      for (const r of rows as Array<T & { id: number }>) {
        const k = `${r.from ?? ""}=>${r.to}`;
        const g = m.get(k) ?? { from: r.from, to: r.to, ids: [] };
        g.ids.push(r.id);
        m.set(k, g);
      }
      return [...m.values()];
    };

    await prisma.$transaction(
      async (tx) => {
        for (const g of groupBy(payPlan)) {
          await tx.payment.updateMany({
            where: { tenant_id: TENANT, id: { in: g.ids }, payment_type: g.from ?? undefined },
            data: { payment_type: g.to }
          });
        }
        for (const g of groupBy(openPlan)) {
          await tx.clientOpeningBalanceEntry.updateMany({
            where: { tenant_id: TENANT, id: { in: g.ids }, payment_type: g.from ?? undefined },
            data: { payment_type: g.to }
          });
        }
        for (const g of groupBy(orderPlan)) {
          await tx.order.updateMany({
            where: {
              tenant_id: TENANT,
              id: { in: g.ids },
              payment_method_ref: g.from ?? undefined
            },
            data: { payment_method_ref: g.to }
          });
        }
        for (const g of priceTypePlan) {
          await tx.order.updateMany({
            where: {
              tenant_id: TENANT,
              price_type: g.from === null ? null : g.from
            },
            data: { price_type: g.to }
          });
        }
        references.payment_method_entries = methods;
        references.price_type_entries = priceTypes;
        settings.references = references;
        await tx.tenant.update({
          where: { id: TENANT },
          data: { settings: settings as object }
        });
      },
      { timeout: 120_000 }
    );
    await invalidateTenantSettingsCache(TENANT).catch(() => undefined);
    await invalidatePriceTypesCache(TENANT).catch(() => undefined);
  }

  console.log(
    JSON.stringify(
      {
        dry: DRY,
        naxtId: naxt.id,
        perechisId: perechis.id,
        deactivate: deactivate.map((d) => d.name),
        payPlan: payPlan.length,
        openPlan: openPlan.length,
        orderPlan: orderPlan.length,
        orderPriceTypePlan: priceTypePlan,
        priceTypeRetarget,
        priceKeep: pricePlan.keepIds,
        priceDeactivate: pricePlan.deactivateIds.length,
        priceNormalize: pricePlan.normalize,
        activeSaleNames: priceTypes
          .filter((pt) => pt.active !== false && String(pt.kind ?? "sale") === "sale")
          .map((pt) => String(pt.name ?? "")),
        paySample: payPlan.slice(0, 8),
        orderSample: orderPlan.slice(0, 8),
        standards: [STANDARD_PAYMENT_NAXT, "Terminal", STANDARD_PAYMENT_PERECHISLENIYE],
        salePriceStandards: [...STANDARD_SALE_PRICE_TYPE_NAMES]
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
