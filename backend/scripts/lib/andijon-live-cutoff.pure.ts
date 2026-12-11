/** Andijon prod: jonli dekabr saqlanadi, cutoff dan oldingi SD tarix almashtiriladi. */

export const ANDIJON_LIVE_CUTOFF_DEFAULT = "2026-12-01";

/** YYYY-MM-DD — cutoff dan oldin (teng emas). */
export function isBeforeLiveCutoff(
  day: string | null | undefined,
  cutoff: string = ANDIJON_LIVE_CUTOFF_DEFAULT
): boolean {
  const d = String(day ?? "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) return false;
  return d < cutoff;
}

export function isOnOrAfterLiveCutoff(
  day: string | null | undefined,
  cutoff: string = ANDIJON_LIVE_CUTOFF_DEFAULT
): boolean {
  const d = String(day ?? "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return d >= cutoff;
}

/** SalesDoc Andijon zakaz raqami (d0_*); ilova sonli raqamlari emas. */
export function isSalesDocAndijonOrderNumber(number: string | null | undefined): boolean {
  return /^d0_/i.test(String(number ?? "").trim());
}

/**
 * Prodda saqlash: cutoff dan keyin (yoki teng) ochilgan hujjat —
 * dekabrda urilgan ilova zakazlari.
 */
export function shouldPreserveAndijonOrder(input: {
  number: string;
  createdAtDay: string;
  cutoff?: string;
}): boolean {
  return isOnOrAfterLiveCutoff(input.createdAtDay, input.cutoff);
}

/** Wipe: cutoff dan oldin; SD d0_* ham, eski import ham. */
export function shouldWipeAndijonOrder(input: {
  number: string;
  createdAtDay: string;
  cutoff?: string;
}): boolean {
  return isBeforeLiveCutoff(input.createdAtDay, input.cutoff);
}

/**
 * To‘lov wipe: paid_at kuni cutoff dan oldin.
 * paid_at bo‘sh bo‘lsa — created_at kuniga qarab (bo‘sh ikkalasi ham → wipe emas, ehtiyot).
 */
export function shouldWipeAndijonPayment(input: {
  paidAtDay: string | null | undefined;
  createdAtDay?: string | null | undefined;
  cutoff?: string;
}): boolean {
  if (isBeforeLiveCutoff(input.paidAtDay, input.cutoff)) return true;
  if (input.paidAtDay && String(input.paidAtDay).trim()) return false;
  return isBeforeLiveCutoff(input.createdAtDay, input.cutoff);
}

export function shouldPreserveAndijonPayment(input: {
  paidAtDay: string | null | undefined;
  cutoff?: string;
}): boolean {
  return isOnOrAfterLiveCutoff(input.paidAtDay, input.cutoff);
}

/** Importga kiritish: faqat cutoff dan oldingi SD qatorlari. */
export function shouldImportDetailRowBeforeCutoff(
  ledgerDay: string,
  cutoff: string = ANDIJON_LIVE_CUTOFF_DEFAULT
): boolean {
  return isBeforeLiveCutoff(ledgerDay, cutoff);
}

/**
 * Roster (PMAND/ANDEX/ANDSV) bor bo‘lsa SD-And / SDU orphan slotlari yopiladi.
 * Login/parolga tegilmaydi — faqat slot kodlari.
 */
export function planAndijonOrphanSlotCodesToEnd(
  slots: Array<{ slot_code: string; label?: string | null }>,
  rosterCodes: Iterable<string>
): string[] {
  const roster = new Set([...rosterCodes].map((c) => c.trim().toUpperCase()).filter(Boolean));
  const out: string[] = [];
  for (const s of slots) {
    const code = s.slot_code.trim();
    const upper = code.toUpperCase();
    if (roster.has(upper)) continue;
    if (
      upper.startsWith("SD-AND") ||
      upper.startsWith("SDU-") ||
      /^A-ANDIJON-/i.test(upper) ||
      /^PMAND100$/i.test(upper)
    ) {
      out.push(code);
    }
  }
  return out.sort();
}

/**
 * Namangan: roster (PMNAM/NAMEX/NAMSV) bor bo‘lsa SD-Nam / SDU orphan slotlari yopiladi.
 * Login/parolga tegilmaydi.
 */
export function planNamanganOrphanSlotCodesToEnd(
  slots: Array<{ slot_code: string; label?: string | null }>,
  rosterCodes: Iterable<string>
): string[] {
  const roster = new Set([...rosterCodes].map((c) => c.trim().toUpperCase()).filter(Boolean));
  const out: string[] = [];
  for (const s of slots) {
    const code = s.slot_code.trim();
    const upper = code.toUpperCase();
    if (roster.has(upper)) continue;
    if (
      upper.startsWith("SD-NAM") ||
      upper.startsWith("SDU-") ||
      /^A-NAMANGAN-/i.test(upper) ||
      /^PMNAM100$/i.test(upper)
    ) {
      out.push(code);
    }
  }
  return out.sort();
}

/**
 * Qoqon: roster (PMQQ/QQEX) bor bo‘lsa SD-Qoq / SDU / f5- orphan slotlari yopiladi.
 * Login/parolga tegilmaydi.
 */
export function planQoqonOrphanSlotCodesToEnd(
  slots: Array<{ slot_code: string; label?: string | null }>,
  rosterCodes: Iterable<string>
): string[] {
  const roster = new Set([...rosterCodes].map((c) => c.trim().toUpperCase()).filter(Boolean));
  const out: string[] = [];
  for (const s of slots) {
    const code = s.slot_code.trim();
    const upper = code.toUpperCase();
    if (roster.has(upper)) continue;
    if (
      upper.startsWith("SD-QOQ") ||
      upper.startsWith("SDU-") ||
      /^A-QOQON-/i.test(upper) ||
      /^F5-/i.test(upper) ||
      /^PMQQ100$/i.test(upper)
    ) {
      out.push(code);
    }
  }
  return out.sort();
}

/** Exceldagi agent kodlari → faqat shu rosterga bog‘lash. */
export function filterRosterCodesPresentInDetail(
  detailAgentCodes: Iterable<string>,
  rosterCodes: Iterable<string>
): string[] {
  const detail = new Set(
    [...detailAgentCodes].map((c) => c.trim().toUpperCase()).filter(Boolean)
  );
  return [...rosterCodes]
    .map((c) => c.trim().toUpperCase())
    .filter((c) => detail.has(c))
    .sort();
}
