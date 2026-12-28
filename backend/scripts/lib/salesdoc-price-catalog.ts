/**
 * SalesDoc tip/sena → tenant «Тип цены» + to‘lov usuli.
 * Katalog: Naxt / Terminal / Перечисление. Default Naxt; Qarzdorlik 2025 → Перечисление.
 */
import type { PrismaClient } from "@prisma/client";
import type { SdPriceType } from "./salesdoc-andijon-load";
import {
  matchSalesDocPaymentMethodId,
  resolveSalesDocPriceTypePaymentOverride,
  SALESDOC_PERECHISLENIYE_PAYMENT_ID,
  SALESDOC_PERECHISLENIYE_PAYMENT_NAME
} from "../../src/modules/payments/salesdoc-price-type-aliases.pure";
import {
  planStandard4SalePriceTypes,
  STANDARD_SALE_PRICE_NAXT,
  STANDARD_SALE_PRICE_PERECHISLENIYE,
  STANDARD_SALE_PRICE_QARZDORLIK,
  STANDARD_SALE_PRICE_TERMINAL,
  type PriceTypeEntryLike
} from "./salesdoc-price-type-standard4.pure";

const TENANT = 1;

/** Standart 3: Naxt / Terminal / Перечисление. Ortiqcha SD ustunlari yaratilmaydi. */
const REQUIRED_METHODS: ReadonlyArray<{
  id: string;
  name: string;
  code: string;
  sort_order: number;
  sync_with_1c: boolean;
}> = [
  { id: "pm-naxt", name: "Naxt", code: "NAXT", sort_order: 1, sync_with_1c: false },
  { id: "pm-terminal", name: "Terminal", code: "TERM", sort_order: 2, sync_with_1c: false },
  {
    id: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
    name: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
    code: "PERECHIS",
    sort_order: 20,
    sync_with_1c: true
  }
];

const EXTRA_METHOD_NAMES = new Set(
  ["naxt_b", "pereches", "консигнация", "наличные", "наличка"].map((s) => s.toLowerCase())
);

type RefBag = Record<string, unknown>;

function asRecord(v: unknown): RefBag {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as RefBag) : {};
}

function asList(v: unknown): RefBag[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as RefBag[]) : [];
}

function codeOf(id: string): string {
  return id.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 20);
}

function findMethodByName(methods: RefBag[], name: string): RefBag | undefined {
  const want = name.trim().toLowerCase();
  return methods.find((m) => String(m.name ?? "").trim().toLowerCase() === want);
}

/** Nom bo‘yicha topadi; yo‘q bo‘lsa id bilan qo‘shadi. Mavjud «Наличные» ni Naxt ga yopmaydi. */
function ensurePaymentMethod(
  methods: RefBag[],
  id: string,
  name: string,
  code: string,
  opts: { sync_with_1c: boolean; sort_order: number; comment?: string | null }
): string {
  const byName = findMethodByName(methods, name);
  if (byName?.id) return String(byName.id);
  const byId = methods.find((m) => m.id === id);
  if (byId) {
    if (!byId.name) byId.name = name;
    return id;
  }
  methods.push({
    id,
    name,
    code,
    currency_code: "UZS",
    sort_order: opts.sort_order,
    comment: opts.comment ?? null,
    color: null,
    active: true,
    sync_with_1c: opts.sync_with_1c
  });
  return id;
}

/** Ortiqcha SD usullari (Naxt_B, Pereches, Консигнация, Наличные) — ustun sifatida o‘chirish. */
function deactivateExtraPaymentMethods(methods: RefBag[]): void {
  for (const m of methods) {
    const name = String(m.name ?? "").trim().toLowerCase().replace(/\s+/g, "_");
    const nameSpaced = String(m.name ?? "").trim().toLowerCase();
    if (
      EXTRA_METHOD_NAMES.has(name) ||
      EXTRA_METHOD_NAMES.has(nameSpaced) ||
      nameSpaced === "naxt_b" ||
      nameSpaced === "naxt b"
    ) {
      m.active = false;
    }
  }
}

export type SalesDocPayMethod = { id: string; name: string; active?: boolean };

/** Tenant to‘lov usullari — import/repair uchun. */
export async function loadSalesDocPaymentMethods(
  prisma: PrismaClient
): Promise<SalesDocPayMethod[]> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: TENANT },
    select: { settings: true }
  });
  const refs = (tenant?.settings as { references?: { payment_method_entries?: unknown } } | null)
    ?.references?.payment_method_entries;
  if (!Array.isArray(refs)) return [];
  return refs
    .filter((x): x is RefBag => !!x && typeof x === "object")
    .map((m) => ({
      id: String(m.id ?? ""),
      name: String(m.name ?? ""),
      active: m.active !== false
    }))
    .filter((m) => m.id && m.name);
}

export async function applySalesDocPriceCatalog(prisma: PrismaClient, priceTypes: SdPriceType[]) {
  const tenant = await prisma.tenant.findUnique({ where: { id: TENANT }, select: { settings: true } });
  const settings = asRecord(tenant?.settings);
  const references = asRecord(settings.references);
  const methods = asList(references.payment_method_entries);

  const idByCanonical = new Map<string, string>();
  for (const req of REQUIRED_METHODS) {
    const id = ensurePaymentMethod(methods, req.id, req.name, req.code, {
      sync_with_1c: req.sync_with_1c,
      sort_order: req.sort_order,
      comment: req.name === SALESDOC_PERECHISLENIYE_PAYMENT_NAME ? null : null
    });
    idByCanonical.set(req.name, id);
  }
  deactivateExtraPaymentMethods(methods);

  const defaultPayId =
    idByCanonical.get("Naxt") ??
    matchSalesDocPaymentMethodId(
      "Naxt",
      methods.map((m) => ({
        id: String(m.id ?? ""),
        name: String(m.name ?? ""),
        active: m.active !== false
      }))
    ) ??
    "pm-naxt";

  const currencies = asList(references.currency_entries);
  if (!currencies.some((c) => String(c.code ?? "").toUpperCase() === "UZS")) {
    currencies.push({
      id: "default-uzs",
      name: "So'm",
      code: "UZS",
      sort_order: 1,
      active: true,
      is_default: currencies.length === 0
    });
  }
  const entries = asList(references.price_type_entries);
  let updated = 0;
  let created = 0;

  /**
   * SD tip/sena ro‘yxatini to‘liq katalogga yozmaymiz — shu sababdan 15+ nusxa ko‘paygan.
   * Faqat Qarzdorlik 2025 (override) + 3 asosiy tip/sena saqlanadi.
   */
  const ensureSalePrice = (
    id: string,
    name: string,
    code: string,
    paymentMethodId: string,
    comment: string | null
  ) => {
    const at = entries.findIndex(
      (e) =>
        e.id === id ||
        String(e.code ?? "").toUpperCase() === code.toUpperCase() ||
        String(e.name ?? "").trim().toLowerCase() === name.trim().toLowerCase()
    );
    if (at >= 0) {
      const prev = entries[at];
      entries[at] = {
        ...prev,
        id: prev.id ?? id,
        name,
        code: prev.code ?? code,
        kind: "sale",
        payment_method_id: paymentMethodId,
        comment: comment ?? prev.comment ?? null,
        active: true
      };
      updated += 1;
      return;
    }
    entries.push({
      id,
      name,
      code,
      payment_method_id: paymentMethodId,
      kind: "sale",
      sort_order: entries.length + 1,
      comment,
      active: true,
      manual: false,
      attached_clients_only: false
    });
    created += 1;
  };

  const terminalPayId = idByCanonical.get("Terminal") ?? defaultPayId;
  const perePayId =
    idByCanonical.get(SALESDOC_PERECHISLENIYE_PAYMENT_NAME) ?? SALESDOC_PERECHISLENIYE_PAYMENT_ID;

  ensureSalePrice("pt-naxt", STANDARD_SALE_PRICE_NAXT, "NAXT", defaultPayId, null);
  ensureSalePrice("pt-terminal", STANDARD_SALE_PRICE_TERMINAL, "TERM", terminalPayId, null);
  ensureSalePrice(
    "pt-perechisleniye",
    STANDARD_SALE_PRICE_PERECHISLENIYE,
    "PERECHIS",
    perePayId,
    null
  );

  const qarzPt =
    priceTypes.find(
      (pt) =>
        !!resolveSalesDocPriceTypePaymentOverride(pt.id) ||
        !!resolveSalesDocPriceTypePaymentOverride(pt.name)
    ) ?? null;
  const qarzOverride =
    (qarzPt
      ? resolveSalesDocPriceTypePaymentOverride(qarzPt.id) ??
        resolveSalesDocPriceTypePaymentOverride(qarzPt.name)
      : null) ?? resolveSalesDocPriceTypePaymentOverride("d0_2");
  if (qarzOverride) {
    ensureSalePrice(
      qarzPt ? `pt-${qarzPt.id}` : "pt-d0_2",
      qarzOverride.priceTypeName,
      qarzPt ? codeOf(qarzPt.id) : "D0_2",
      qarzOverride.paymentMethodId,
      qarzOverride.comment
    );
  }

  const entryLikes: PriceTypeEntryLike[] = entries.map((e) => ({
    id: String(e.id ?? ""),
    name: String(e.name ?? ""),
    code: e.code == null ? null : String(e.code),
    kind: e.kind == null ? "sale" : String(e.kind),
    active: e.active !== false,
    payment_method_id: e.payment_method_id == null ? null : String(e.payment_method_id)
  }));
  const plan = planStandard4SalePriceTypes(entryLikes, {
    naxtId: defaultPayId,
    terminalId: terminalPayId,
    perechisleniyeId: perePayId
  });
  const byId = new Map(entries.map((e) => [String(e.id ?? ""), e]));
  for (const id of plan.deactivateIds) {
    const row = byId.get(id);
    if (row) row.active = false;
  }
  for (const n of plan.normalize) {
    const row = byId.get(n.id);
    if (!row) continue;
    row.name = n.name;
    row.active = true;
    if (n.payment_method_id) row.payment_method_id = n.payment_method_id;
    if (n.name === STANDARD_SALE_PRICE_QARZDORLIK) {
      row.comment = qarzOverride?.comment ?? "Qarzdorlik 2025";
    }
  }

  references.payment_method_entries = methods;
  references.currency_entries = currencies;
  references.price_type_entries = entries;
  settings.references = references;
  await prisma.tenant.update({ where: { id: TENANT }, data: { settings: settings as object } });
  try {
    const { invalidatePriceTypesCache, invalidateTenantSettingsCache } = await import(
      "../../src/lib/redis-cache"
    );
    await invalidateTenantSettingsCache(TENANT);
    await invalidatePriceTypesCache(TENANT);
  } catch {
    /* script muhitida redis bo‘lmasa ham DB yozilgan */
  }
  return {
    created,
    updated,
    deactivated: plan.deactivateIds.length,
    kept: plan.keepIds,
    total: entries.length,
    paymentMethods: methods.length,
    defaultPayId,
    idByCanonical: Object.fromEntries(idByCanonical)
  };
}
