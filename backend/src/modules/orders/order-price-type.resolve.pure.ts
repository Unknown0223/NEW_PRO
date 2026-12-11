/**
 * Buyurtma / bonus-preview uchun narx turi kalitini normalizatsiya qiladi.
 * Mobil ba'zan placeholder (`default`) yuboradi; UI boshqa turdagi narxni
 * ko‘rsatishi mumkin — backend esa aniq kalit bo‘yicha qidiradi → NoPrice.
 */

const PLACEHOLDER_PRICE_TYPES = new Set([
  "default",
  "auto",
  "none",
  "null",
  "undefined",
  "-"
]);

export function isUnsetOrderPriceType(raw: string | null | undefined): boolean {
  const t = (raw ?? "").trim();
  if (!t) return true;
  return PLACEHOLDER_PRICE_TYPES.has(t.toLowerCase());
}

/**
 * Tenant `price_type_entries` dan faol sale kalitlari (product_prices.price_type).
 * Kod bo‘lsa kod, aks holda nom — `priceTypeKey` bilan bir xil.
 */
export function saleCatalogPriceTypeKeys(
  entries: readonly {
    kind?: string | null;
    active?: boolean | null;
    name?: string | null;
    code?: string | null;
  }[]
): string[] {
  const out: string[] = [];
  for (const e of entries) {
    if (e.kind != null && e.kind !== "sale") continue;
    if (e.active === false) continue;
    const code = (e.code ?? "").trim();
    const name = (e.name ?? "").trim();
    const key = code || name;
    if (!key || isUnsetOrderPriceType(key)) continue;
    if (!out.includes(key)) out.push(key);
  }
  return out;
}

/**
 * 1) so‘ralgan haqiqiy kalit
 * 2) mijozning price_type
 * 3) katalogdagi birinchi sale turi
 * 4) fallback (odatda retail)
 */
export function resolveEffectiveOrderPriceType(input: {
  requested?: string | null;
  clientPriceType?: string | null;
  catalogPriceTypes?: readonly string[] | null;
  fallback?: string;
}): string {
  const catalog = (input.catalogPriceTypes ?? [])
    .map((s) => s.trim())
    .filter((s) => !isUnsetOrderPriceType(s));
  const catalogLower = new Set(catalog.map((s) => s.toLowerCase()));

  const requested = (input.requested ?? "").trim();
  // Eski mobil `default` → `retail` qilib yuborgan; katalogda retail yo‘q (aksit 1/2/3).
  const requestedMissingFromCatalog =
    requested.toLowerCase() === "retail" &&
    catalog.length > 0 &&
    !catalogLower.has("retail");
  if (!isUnsetOrderPriceType(requested) && !requestedMissingFromCatalog) {
    return requested;
  }

  const client = (input.clientPriceType ?? "").trim();
  if (!isUnsetOrderPriceType(client)) return client;

  if (catalog.length > 0) return catalog[0]!;

  const fallback = (input.fallback ?? "retail").trim();
  return fallback || "retail";
}
