/** Filial hujjat ID lariga prefiks (Andijon/Namangan chalkashmasin). */

export const NAMANGAN_DOC_PREFIX = "nm_";

/** Bo‘sh emas bo‘lsa boshiga prefiks; allaqachon bor bo‘lsa takrorlamaydi. */
export function withBranchDocPrefix(raw: string, prefix: string): string {
  const t = String(raw ?? "").trim();
  if (!t) return "";
  const p = String(prefix ?? "").trim();
  if (!p) return t;
  if (t.toLowerCase().startsWith(p.toLowerCase())) return t;
  return `${p}${t}`;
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
