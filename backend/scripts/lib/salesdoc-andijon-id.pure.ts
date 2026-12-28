/** Andijon SalesDoc ID lariga `an_` prefiks (nusxa/solishtirish). */

export const SALESDOC_ANDIJON_ID_PREFIX = "an_";

/** Bo‘sh emas ID ga `an_` qo‘shadi; allaqachon bor bo‘lsa qayta qo‘shmaydi. */
export function salesDocAndijonPrefixedId(id: string, maxLen = 64): string {
  const s = String(id ?? "").trim();
  if (!s) return "";
  if (s.startsWith(SALESDOC_ANDIJON_ID_PREFIX)) return s.slice(0, maxLen);
  return `${SALESDOC_ANDIJON_ID_PREFIX}${s}`.slice(0, maxLen);
}
