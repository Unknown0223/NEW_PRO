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

export type ZpSlotLink = {
  slotId: number;
  slotCode: string;
  slotType: string;
  branch: string;
  userId: number;
  userName: string;
  startedAt: string;
  endedAt: string | null;
  superviseeSlotIds: number[];
};

export type ZpOccupancyRow = {
  slotId: number;
  slotCode: string;
  slotType: string;
  branch: string;
  userId: number;
  userName: string;
  startedAt: string;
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

/**
 * Har slot: oxirgi/ochiq link tepada (kod ko‘rinadi);
 * oydagi oldingi linklar pastda qizil, kod yashirin.
 */
export function buildZpOccupancyRows(links: ZpSlotLink[]): ZpOccupancyRow[] {
  const bySlot = new Map<number, ZpSlotLink[]>();
  for (const link of links) {
    const list = bySlot.get(link.slotId) ?? [];
    list.push(link);
    bySlot.set(link.slotId, list);
  }
  const out: ZpOccupancyRow[] = [];
  // Insertion order = query sort_order (slotId bo‘yicha qayta saralamaslik)
  const slotIds = [...bySlot.keys()];
  for (const slotId of slotIds) {
    const group = (bySlot.get(slotId) ?? []).slice().sort((a, b) => {
      const ae = a.endedAt ? Date.parse(a.endedAt) : Number.POSITIVE_INFINITY;
      const be = b.endedAt ? Date.parse(b.endedAt) : Number.POSITIVE_INFINITY;
      if (ae !== be) return be - ae;
      return Date.parse(b.startedAt) - Date.parse(a.startedAt);
    });
    group.forEach((link, index) => {
      const isLegacy = index > 0;
      out.push({
        ...link,
        isReplacementLegacy: isLegacy,
        showSlotCode: !isLegacy,
        red: isLegacy
      });
    });
  }
  return out;
}
