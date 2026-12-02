/**
 * SalesDoc tip/sena → tenant «Тип цены» + to‘lov usuli (1:1).
 * Default: Naxt. Faqat Qarzdorlik 2025 → Перечисление + comment (konsignatsiya).
 */
import type { PrismaClient } from "@prisma/client";
import type { SdPriceType } from "./salesdoc-andijon-load";
import {
  matchSalesDocPaymentMethodId,
  resolveSalesDocPaymentTypeLabel,
  resolveSalesDocPriceTypePaymentOverride,
  SALESDOC_PERECHISLENIYE_PAYMENT_ID,
  SALESDOC_PERECHISLENIYE_PAYMENT_NAME
} from "../../src/modules/payments/salesdoc-price-type-aliases.pure";

const TENANT = 1;

/** SD ustunlari bilan 1:1 — mavjud Naxt/Terminal ustiga yoziladi, yangi «Наличные» ochilmaydi. */
const REQUIRED_METHODS: ReadonlyArray<{
  id: string;
  name: string;
  code: string;
  sort_order: number;
  sync_with_1c: boolean;
}> = [
  { id: "pm-naxt", name: "Naxt", code: "NAXT", sort_order: 1, sync_with_1c: false },
  { id: "pm-terminal", name: "Terminal", code: "TERM", sort_order: 2, sync_with_1c: false },
  { id: "pm-naxt-b", name: "Naxt_B", code: "NAXTB", sort_order: 3, sync_with_1c: false },
  { id: "pm-pereches", name: "Pereches", code: "PERECHES", sort_order: 4, sync_with_1c: false },
  {
    id: "pm-konsignatsiya",
    name: "Консигнация",
    code: "KONSIG",
    sort_order: 5,
    sync_with_1c: false
  },
  {
    id: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
    name: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
    code: "PERECHIS",
    sort_order: 20,
    sync_with_1c: true
  }
];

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

/** Duplikat «Наличные» (pm-naxt eski) — Naxt bor bo‘lsa ustun sifatida o‘chiramiz. */
function deactivateDuplicateNalichnye(methods: RefBag[]): void {
  const hasNaxt = methods.some(
    (m) => m.active !== false && String(m.name ?? "").trim().toLowerCase() === "naxt"
  );
  if (!hasNaxt) return;
  for (const m of methods) {
    const name = String(m.name ?? "").trim().toLowerCase();
    if (name === "наличные" || name === "наличка") {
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
  deactivateDuplicateNalichnye(methods);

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
  priceTypes.forEach((pt, index) => {
    const override =
      resolveSalesDocPriceTypePaymentOverride(pt.id) ??
      resolveSalesDocPriceTypePaymentOverride(pt.name);
    const code = codeOf(pt.id);
    const id = `pt-${pt.id}`;
    const tipName = override?.priceTypeName ?? pt.name;
    const payLabel =
      override?.paymentMethodName ??
      resolveSalesDocPaymentTypeLabel(tipName) ??
      resolveSalesDocPaymentTypeLabel(pt.id) ??
      "Naxt";
    const paymentMethodId =
      override?.paymentMethodId ?? idByCanonical.get(payLabel) ?? defaultPayId;
    const at = entries.findIndex((e) => String(e.code ?? "").toUpperCase() === code || e.id === id);
    if (at >= 0) {
      const prev = entries[at];
      entries[at] = {
        ...prev,
        id: prev.id ?? id,
        name: tipName || prev.name,
        code: prev.code ?? code,
        kind: prev.kind ?? pt.kind,
        payment_method_id: paymentMethodId,
        comment: override?.comment ?? prev.comment ?? null,
        active: true
      };
      updated += 1;
      return;
    }
    entries.push({
      id,
      name: tipName,
      code,
      payment_method_id: paymentMethodId,
      kind: pt.kind,
      sort_order: index + 1,
      comment: override?.comment ?? null,
      active: true,
      manual: false,
      attached_clients_only: false
    });
    created += 1;
  });
  references.payment_method_entries = methods;
  references.currency_entries = currencies;
  references.price_type_entries = entries;
  settings.references = references;
  await prisma.tenant.update({ where: { id: TENANT }, data: { settings: settings as object } });
  return {
    created,
    updated,
    total: entries.length,
    paymentMethods: methods.length,
    defaultPayId,
    idByCanonical: Object.fromEntries(idByCanonical)
  };
}
