/** Filial hujjat ID lariga prefiks (Andijon/Namangan/Qoqon chalkashmasin). */

export const NAMANGAN_DOC_PREFIX = "nm_";
/** Qoqon lokal: `f5-` o‘rniga `qq_` (ombor `f5-WH` bilan birga ajratadi). */
export const QOQON_DOC_PREFIX = "qq_";

/**
 * Qoqon ID: faqat filial `f5-` (yoki xato `nm_`) olib tashlanadi.
 * `d0_` / `a0_` / `y2_` joyida qoladi.
 * `f5-a0_1228` → `qq_a0_1228`, `d0_529` → `qq_d0_529`, `qq_y2_2300` → `qq_y2_2300`.
 */
export function normalizeQoqonDocId(raw: string): string {
  let t = String(raw ?? "").trim();
  if (!t) return "";
  t = t.replace(/^(?:f[0-9]-)+/i, "");
  if (t.toLowerCase().startsWith(QOQON_DOC_PREFIX.toLowerCase())) return t;
  t = t.replace(/^nm_/i, "");
  return `${QOQON_DOC_PREFIX}${t}`;
}

/** Bo‘sh emas bo‘lsa boshiga prefiks; allaqachon bor bo‘lsa takrorlamaydi. */
export function withBranchDocPrefix(raw: string, prefix: string): string {
  const t = String(raw ?? "").trim();
  if (!t) return "";
  const p = String(prefix ?? "").trim();
  if (!p) return t;
  if (p === QOQON_DOC_PREFIX) return normalizeQoqonDocId(t);
  if (t.toLowerCase().startsWith(p.toLowerCase())) return t;
  return `${p}${t}`;
}

/** Excel/eski `f5-d0_*` → bare `d0_*` (keyin `qq_` qo‘yiladi). */
export function stripLegacyFilialDocPrefix(raw: string): string {
  return String(raw ?? "")
    .trim()
    .replace(/^f[0-9]+-/i, "")
    .replace(/^(nm_|qq_)/i, "");
}

export function matchDetailDealer(
  dealerRaw: string,
  expected: "andijon" | "namangan" | "qoqon"
): boolean {
  const d = dealerRaw.trim().toLowerCase();
  if (!d) return expected === "andijon"; // Andijon Excel ba’zan bo‘sh diler
  if (expected === "andijon") return /^andijon$/i.test(d);
  if (expected === "namangan") return /^namangan$/i.test(d);
  if (expected === "qoqon") return /qoqon|kokand|qo‘qon|коканд/i.test(d);
  return false;
}
