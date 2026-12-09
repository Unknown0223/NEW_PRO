/** SalesDoc sana, hujjat raqami va narx turi nomlari. */

import {
  resolveSalesDocPriceTypeName,
  SALESDOC_PRICE_TYPE_ALIASES
} from "../../src/modules/payments/salesdoc-price-type-aliases.pure";

/** Lokal nusxada hamma oy kiradi. Kesish faqat bo‘sh qolsa. */
export const LIVE_CUTOFF = "2099-01-01";

const sdPriceTypeNames = new Map<string, string>();

export type SdPriceType = { id: string; name: string; kind: "sale" | "purchase" };

/** Tovar sahifasi `buyPrices` / `purchasePrices`. Nom topilmasa kod o‘zi. */
export function rememberPriceTypes(
  rows: Array<{ text?: string; value?: string }>,
  kind: "sale" | "purchase"
): SdPriceType[] {
  const out: SdPriceType[] = [];
  for (const row of rows) {
    const id = String(row.value ?? "").trim();
    const name = String(row.text ?? "").trim();
    if (!id || !name) continue;
    sdPriceTypeNames.set(id, name);
    out.push({ id, name, kind });
  }
  return out;
}

/** buyPrices da yo‘q tip/sena (masalan d0_2) — alias yoki id. */
export function rememberPriceTypeIds(ids: Iterable<string>, kind: "sale" | "purchase" = "sale"): SdPriceType[] {
  const out: SdPriceType[] = [];
  for (const raw of ids) {
    const id = String(raw ?? "").trim();
    if (!id || sdPriceTypeNames.has(id)) continue;
    const name = resolveSalesDocPriceTypeName(id, sdPriceTypeNames);
    sdPriceTypeNames.set(id, name);
    out.push({ id, name, kind });
  }
  // Aliaslar ham katalogga kirsin (hatto lineda bo‘lmasa)
  for (const [id, name] of Object.entries(SALESDOC_PRICE_TYPE_ALIASES)) {
    if (sdPriceTypeNames.has(id)) continue;
    sdPriceTypeNames.set(id, name);
    out.push({ id, name, kind });
  }
  return out;
}

export function sdPriceTypeName(id: string): string {
  const key = id.trim();
  return resolveSalesDocPriceTypeName(key, sdPriceTypeNames);
}

function realDay(raw: string): string {
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2000 || mo < 1 || mo > 12 || d < 1 || d > 31) return "";
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** Mijoz kartasidagi kun: yetkazilgan, bo‘lmasa yuklangan, bo‘lmasa ochilgan kun. */
export function sdLedgerDate(date: string, dateLoad: string, dateDeliver: string): string {
  return realDay(dateDeliver) || realDay(dateLoad) || realDay(date);
}

/** Hujjat raqami. `d0_` qoladi — lokal bazadagi qator shu bilan topiladi.
 *  Yangi dilerda `SALESDOC_ORDER_PREFIX=f6-` qo‘yilsa raqam boshqa filialniki bilan aralashmaydi. */
export function sdOrderNumber(id: string): string {
  const prefix = process.env.SALESDOC_ORDER_PREFIX ?? "";
  const bare = id.replace(/^f\d+-/, "");
  return `${prefix}${bare}`.slice(0, 64);
}

/**
 * Marked / Excel filial prefiksi.
 * Andijon (1) — yo‘q; Namangan (2) — `f2-` (JSON); Qoqon (5) — `qq_` (`f5-` emas).
 * Boshqa dilerlar — `f{id}-`.
 */
export function salesDocMarkedOrderPrefix(dealerId: string): string {
  if (dealerId === "1") return "";
  if (dealerId === "5") return "qq_";
  return `f${dealerId}-`;
}

/** Katalog nomi bo‘lsa shu; bo‘lmasa SalesDoc id (d0_8) qoladi. */
export function salesDocProductLabel(id: string, catalogName: string | null | undefined): string {
  const code = String(id ?? "").trim().slice(0, 64);
  const name = String(catalogName ?? "").trim();
  if (!name || name === code) return code.slice(0, 300);
  return name.slice(0, 300);
}
