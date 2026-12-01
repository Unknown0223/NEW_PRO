/**
 * SalesDoc buyPrices da yo‘q, lekin sale-lines da uchraydigan tip/sena.
 * Qoqon kassa kartasi ustunlari bilan moslash.
 */
export const SALESDOC_PRICE_TYPE_ALIASES: Readonly<Record<string, string>> = {
  d0_2: "Qarzdorlik 2025",
  d0_10: "Perecheniye",
  d0_18: "Naxt B2"
};

export function resolveSalesDocPriceTypeName(
  id: string,
  known: ReadonlyMap<string, string> | Readonly<Record<string, string>>
): string {
  const key = id.trim();
  if (!key) return key;
  if (known instanceof Map) {
    const hit = known.get(key);
    if (hit) return hit;
  } else {
    const hit = Object.prototype.hasOwnProperty.call(known, key)
      ? (known as Record<string, string>)[key]
      : undefined;
    if (hit) return hit;
  }
  return SALESDOC_PRICE_TYPE_ALIASES[key] ?? key;
}
