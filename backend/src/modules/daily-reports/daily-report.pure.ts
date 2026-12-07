/** Kunlik Telegram hisobotlari: ish kuni, kassa va savdo varaqalari. */

export const DAILY_REPORT_TZ = "Asia/Tashkent";
const SEND_WINDOW_MIN = 10;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const CASH_RE = /naqd|naxt|cash|налич|pm-cash|нал\b/i;

export type MoneyAmount = { branch: string; amount: number };

export type PieceLine = {
  branch: string;
  category: string;
  consignment: boolean;
  soldQty: number;
  returnedQty: number;
  sortOrder?: number | null;
};

export type KassaRow = {
  n: number;
  branch: string;
  kirim: number | null;
  naxt: number | null;
  debt: number | null;
};

export type KassaSheet = {
  rows: KassaRow[];
  totals: { kirim: number; naxt: number; debt: number };
};

export type PieceCell = { naqt: number; konsignatsiya: number };

export type SalesSheet = {
  moneyRows: Array<{ branch: string; savdo: number | null; kirim: number | null }>;
  moneyTotals: { savdo: number; kirim: number };
  categories: string[];
  pieceRows: Array<{ branch: string; cells: Record<string, PieceCell> }>;
  pieceTotals: Record<string, PieceCell>;
};

export type DailyReportSettings = {
  enabled: boolean;
  botToken: string;
  chatIds: string[];
  kassaTime: string;
  salesTime: string;
  lastKassaDate: string;
  lastSalesDate: string;
};

export type DailyReportPatch = {
  enabled?: boolean;
  botToken?: string;
  clearBotToken?: boolean;
  chatIds?: string[];
  kassaTime?: string;
  salesTime?: string;
};

type ZonedParts = { isoDate: string; weekday: number; hour: number; minute: number };

const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function zonedParts(date: Date, timeZone = DAILY_REPORT_TZ): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short"
  });
  const bag = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    isoDate: `${bag.year}-${bag.month}-${bag.day}`,
    weekday: WEEKDAY[bag.weekday ?? ""] ?? 0,
    hour: Number(bag.hour),
    minute: Number(bag.minute)
  };
}

export function addIsoDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

/** Yakshanba — hisobot yo'q. Dushanba shanbani, qolgan kunlar kechagini oladi. */
export function reportBusinessDate(now: Date, timeZone = DAILY_REPORT_TZ): string | null {
  const parts = zonedParts(now, timeZone);
  if (parts.weekday === 0) return null;
  return addIsoDays(parts.isoDate, parts.weekday === 1 ? -2 : -1);
}

export function shouldSendReport(args: {
  now: Date;
  timeHm: string;
  lastBusinessDate: string;
  timeZone?: string;
}): { send: boolean; businessDate: string | null } {
  const businessDate = reportBusinessDate(args.now, args.timeZone);
  if (!businessDate) return { send: false, businessDate: null };
  if (args.lastBusinessDate === businessDate) return { send: false, businessDate };
  const match = TIME_RE.exec(args.timeHm.trim());
  if (!match) return { send: false, businessDate };
  const slot = Number(match[1]) * 60 + Number(match[2]);
  const parts = zonedParts(args.now, args.timeZone);
  const nowMin = parts.hour * 60 + parts.minute;
  if (nowMin < slot || nowMin >= slot + SEND_WINDOW_MIN) return { send: false, businessDate };
  return { send: true, businessDate };
}

export function tashkentDayRange(isoDate: string): { from: Date; to: Date } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const fromMs = Date.UTC(y!, (m ?? 1) - 1, d ?? 1) - 5 * 60 * 60 * 1000;
  return { from: new Date(fromMs), to: new Date(fromMs + 24 * 60 * 60 * 1000) };
}

export function formatReportDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export function isCashPaymentType(raw: string): boolean {
  return CASH_RE.test(raw.trim());
}

function positive(n: number): number | null {
  return n > 0 ? n : null;
}

function sumMap(rows: MoneyAmount[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    const branch = row.branch.trim();
    if (!branch || !(row.amount > 0)) continue;
    map.set(branch, (map.get(branch) ?? 0) + row.amount);
  }
  return map;
}

function orderedNames(order: string[], names: Set<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of order) {
    const t = name.trim();
    if (!t || !names.has(t) || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  const rest = [...names].filter((n) => !seen.has(n)).sort((a, b) => a.localeCompare(b, "ru"));
  return [...out, ...rest];
}

export function buildKassaSheet(input: {
  branchOrder: string[];
  kirim: MoneyAmount[];
  naxt: MoneyAmount[];
  debt: MoneyAmount[];
}): KassaSheet {
  const kirim = sumMap(input.kirim);
  const naxt = sumMap(input.naxt);
  const debt = sumMap(input.debt);
  const names = new Set<string>([...kirim.keys(), ...naxt.keys(), ...debt.keys()]);
  const rows: KassaRow[] = orderedNames(input.branchOrder, names).map((branch, i) => ({
    n: i + 1,
    branch,
    kirim: positive(kirim.get(branch) ?? 0),
    naxt: positive(naxt.get(branch) ?? 0),
    debt: positive(debt.get(branch) ?? 0)
  }));
  return {
    rows,
    totals: {
      kirim: [...kirim.values()].reduce((s, n) => s + n, 0),
      naxt: [...naxt.values()].reduce((s, n) => s + n, 0),
      debt: [...debt.values()].reduce((s, n) => s + n, 0)
    }
  };
}

function netQty(sold: number, returned: number): number {
  return Math.max(0, sold - returned);
}

export function buildSalesSheet(input: {
  branchOrder: string[];
  sales: MoneyAmount[];
  refunds: MoneyAmount[];
  kirim: MoneyAmount[];
  pieces: PieceLine[];
}): SalesSheet {
  const sales = sumMap(input.sales);
  const refunds = sumMap(input.refunds);
  const kirim = sumMap(input.kirim);
  const savdo = new Map<string, number>();
  for (const branch of new Set([...sales.keys(), ...refunds.keys()])) {
    const net = (sales.get(branch) ?? 0) - (refunds.get(branch) ?? 0);
    if (net > 0) savdo.set(branch, net);
  }
  const moneyNames = new Set<string>([...savdo.keys(), ...kirim.keys()]);
  const moneyRows = orderedNames(input.branchOrder, moneyNames).map((branch) => ({
    branch,
    savdo: positive(savdo.get(branch) ?? 0),
    kirim: positive(kirim.get(branch) ?? 0)
  }));

  const cells = new Map<string, Map<string, PieceCell>>();
  const sortOf = new Map<string, number>();
  for (const line of input.pieces) {
    const branch = line.branch.trim();
    const category = line.category.trim();
    const qty = netQty(line.soldQty, line.returnedQty);
    if (!branch || !category || qty <= 0) continue;
    const row = cells.get(branch) ?? new Map<string, PieceCell>();
    const prev = row.get(category) ?? { naqt: 0, konsignatsiya: 0 };
    if (line.consignment) prev.konsignatsiya += qty;
    else prev.naqt += qty;
    row.set(category, prev);
    cells.set(branch, row);
    const sort = line.sortOrder ?? 9999;
    sortOf.set(category, Math.min(sortOf.get(category) ?? sort, sort));
  }
  const categories = [...sortOf.keys()].sort((a, b) => {
    const d = (sortOf.get(a) ?? 9999) - (sortOf.get(b) ?? 9999);
    return d !== 0 ? d : a.localeCompare(b, "ru");
  });
  const pieceNames = new Set<string>([...moneyNames, ...cells.keys()]);
  const pieceRows = orderedNames(input.branchOrder, pieceNames).map((branch) => ({
    branch,
    cells: Object.fromEntries(cells.get(branch) ?? [])
  }));
  const pieceTotals: Record<string, PieceCell> = {};
  for (const category of categories) {
    const total = { naqt: 0, konsignatsiya: 0 };
    for (const row of pieceRows) {
      const cell = row.cells[category];
      if (!cell) continue;
      total.naqt += cell.naqt;
      total.konsignatsiya += cell.konsignatsiya;
    }
    pieceTotals[category] = total;
  }
  return {
    moneyRows,
    moneyTotals: {
      savdo: [...savdo.values()].reduce((s, n) => s + n, 0),
      kirim: [...kirim.values()].reduce((s, n) => s + n, 0)
    },
    categories,
    pieceRows,
    pieceTotals
  };
}

function asRecord(v: unknown): Record<string, unknown> {
  if (v != null && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  return {};
}

function timeOr(raw: unknown, fallback: string): string {
  const t = typeof raw === "string" ? raw.trim() : "";
  return TIME_RE.test(t) ? t : fallback;
}

function chatList(raw: unknown): string[] {
  const source = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[\s,;]+/) : [];
  const out: string[] = [];
  for (const item of source) {
    const id = String(item).trim();
    if (!id || out.includes(id)) continue;
    out.push(id);
    if (out.length >= 20) break;
  }
  return out;
}

export function parseDailyReportSettings(raw: unknown): DailyReportSettings {
  const row = asRecord(raw);
  return {
    enabled: row.enabled === true,
    botToken: typeof row.botToken === "string" ? row.botToken.trim() : "",
    chatIds: chatList(row.chatIds),
    kassaTime: timeOr(row.kassaTime, "09:00"),
    salesTime: timeOr(row.salesTime, "09:00"),
    lastKassaDate: typeof row.lastKassaDate === "string" ? row.lastKassaDate : "",
    lastSalesDate: typeof row.lastSalesDate === "string" ? row.lastSalesDate : ""
  };
}

export function applyDailyReportPatch(current: DailyReportSettings, patch: DailyReportPatch): DailyReportSettings {
  const next = { ...current, chatIds: [...current.chatIds] };
  if (patch.enabled !== undefined) next.enabled = patch.enabled;
  if (patch.clearBotToken) next.botToken = "";
  else if (typeof patch.botToken === "string" && patch.botToken.trim()) next.botToken = patch.botToken.trim();
  if (patch.chatIds !== undefined) next.chatIds = chatList(patch.chatIds);
  if (patch.kassaTime !== undefined) next.kassaTime = timeOr(patch.kassaTime, current.kassaTime);
  if (patch.salesTime !== undefined) next.salesTime = timeOr(patch.salesTime, current.salesTime);
  return next;
}

export function maskDailyReportSettings(settings: DailyReportSettings) {
  const token = settings.botToken.trim();
  return {
    enabled: settings.enabled,
    hasBotToken: token.length > 0,
    tokenTail: token.length > 4 ? token.slice(-4) : "",
    chatIds: settings.chatIds,
    kassaTime: settings.kassaTime,
    salesTime: settings.salesTime,
    lastKassaDate: settings.lastKassaDate,
    lastSalesDate: settings.lastSalesDate
  };
}
