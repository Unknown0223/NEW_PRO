/** ZP dashboard: oy list nomi va slot almashish qatorlari. */

const MONTH_LATIN = [
  "YANVAR",
  "FEVRAL",
  "MART",
  "APREL",
  "MAY",
  "IYUN",
  "IYUL",
  "AVGUST",
  "SENTABR",
  "OKTYABR",
  "NOYABR",
  "DEKABR"
] as const;

export type ZpSlotMeta = {
  slotId: number;
  slotCode: string;
  slotType: string;
  branch: string;
  superviseeSlotIds: number[];
};

export type ZpSlotLink = ZpSlotMeta & {
  userId: number;
  userName: string;
  startedAt: string;
  endedAt: string | null;
};

export type ZpOccupancyRow = {
  slotId: number;
  slotCode: string;
  slotType: string;
  branch: string;
  userId: number | null;
  userName: string;
  startedAt: string | null;
  endedAt: string | null;
  superviseeSlotIds: number[];
  isReplacementLegacy: boolean;
  showSlotCode: boolean;
  red: boolean;
};

export function formatZpSheetName(year: number, month1to12: number): string {
  const label = MONTH_LATIN[month1to12 - 1] ?? `M${month1to12}`;
  return `${label}_${year}`;
}

/** Hisobot oyi (Toshkent) uchun yil/oy. */
export function zpReportYearMonth(now: Date, timeZone = "Asia/Tashkent"): { year: number; month: number } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit"
  });
  const bag = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return { year: Number(bag.year), month: Number(bag.month) };
}

/** Link hisobot oyi `[from, to)` bilan kesishadimi. */
export function zpLinkOverlapsMonth(
  startedAt: string,
  endedAt: string | null,
  fromIso: string,
  toIso: string
): boolean {
  const start = Date.parse(startedAt);
  const end = endedAt ? Date.parse(endedAt) : Number.POSITIVE_INFINITY;
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (!Number.isFinite(start) || !Number.isFinite(from) || !Number.isFinite(to)) return false;
  return start < to && end > from;
}

export function filterZpLinksForMonth(
  links: ZpSlotLink[],
  fromIso: string,
  toIso: string
): ZpSlotLink[] {
  return links.filter((l) => zpLinkOverlapsMonth(l.startedAt, l.endedAt, fromIso, toIso));
}

/**
 * Har slot (tartib saqlanadi): oydagi linklar — yangi tepada;
 * link yo‘q → bo‘sh o‘rin (kod bor, ism yo‘q).
 */
export function buildZpOccupancyRows(slots: ZpSlotMeta[], links: ZpSlotLink[]): ZpOccupancyRow[] {
  const bySlot = new Map<number, ZpSlotLink[]>();
  for (const link of links) {
    const list = bySlot.get(link.slotId) ?? [];
    list.push(link);
    bySlot.set(link.slotId, list);
  }
  const out: ZpOccupancyRow[] = [];
  for (const slot of slots) {
    const group = (bySlot.get(slot.slotId) ?? []).slice().sort((a, b) => {
      const ae = a.endedAt ? Date.parse(a.endedAt) : Number.POSITIVE_INFINITY;
      const be = b.endedAt ? Date.parse(b.endedAt) : Number.POSITIVE_INFINITY;
      if (ae !== be) return be - ae;
      return Date.parse(b.startedAt) - Date.parse(a.startedAt);
    });
    if (group.length === 0) {
      out.push({
        slotId: slot.slotId,
        slotCode: slot.slotCode,
        slotType: slot.slotType,
        branch: slot.branch,
        userId: null,
        userName: "",
        startedAt: null,
        endedAt: null,
        superviseeSlotIds: slot.superviseeSlotIds,
        isReplacementLegacy: false,
        showSlotCode: true,
        red: false
      });
      continue;
    }
    group.forEach((link, index) => {
      const isLegacy = index > 0;
      out.push({
        slotId: slot.slotId,
        slotCode: slot.slotCode,
        slotType: slot.slotType,
        branch: slot.branch,
        userId: link.userId,
        userName: link.userName,
        startedAt: link.startedAt,
        endedAt: link.endedAt,
        superviseeSlotIds: slot.superviseeSlotIds,
        isReplacementLegacy: isLegacy,
        showSlotCode: !isLegacy,
        red: isLegacy
      });
    });
  }
  return out;
}
