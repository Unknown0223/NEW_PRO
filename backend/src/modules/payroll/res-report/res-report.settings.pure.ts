import type {
  ResDateMode,
  ResSheetNameMode,
  ResTelegramSettingsDto,
  ResTelegramSettingsPatch,
  ResTelegramSettingsStored
} from "./res-report.types";

/** `NOYABR_2026` andozasiga mos o'zbekcha oy nomlari (1..12). */
export const UZ_MONTH_SHEETS = [
  "YANVAR",
  "FEVRAL",
  "MART",
  "APREL",
  "MAY",
  "IYUN",
  "IYUL",
  "AVGUST",
  "SENTYABR",
  "OKTYABR",
  "NOYABR",
  "DEKABR"
] as const;

export const EN_MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
] as const;

export const RES_SETTINGS_KEY = "res_report_telegram";

export const DEFAULT_RES_TELEGRAM_SETTINGS: ResTelegramSettingsStored = {
  enabled: false,
  botToken: "",
  chatId: "",
  messageThreadId: null,
  sendHour: 8,
  sendMinute: 30,
  skipSunday: true,
  sheetNameMode: "month",
  dateMode: "prev_workday",
  includeVacantSlots: true,
  includeHelperSheets: false,
  includeWebLink: true,
  shareTtlHours: 168,
  publicWebUrl: "",
  shareTokenVersion: 1,
  captionTemplate: "",
  lastSentDate: null,
  lastSentAt: null,
  lastError: null,
  lastMessageId: null
};

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function cleanStr(v: unknown, max = 500): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function nullableStr(v: unknown, max = 500): string | null {
  const s = cleanStr(v, max);
  return s ? s : null;
}

function nullablePosInt(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function normSheetMode(v: unknown): ResSheetNameMode {
  return v === "fixed_noyabr" ? "fixed_noyabr" : "month";
}

function normDateMode(v: unknown): ResDateMode {
  return v === "today" ? "today" : "prev_workday";
}

export function normalizeResTelegramSettings(raw: unknown): ResTelegramSettingsStored {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_RES_TELEGRAM_SETTINGS;
  return {
    enabled: typeof o.enabled === "boolean" ? o.enabled : d.enabled,
    botToken: cleanStr(o.botToken, 200),
    chatId: cleanStr(o.chatId, 128),
    messageThreadId: nullablePosInt(o.messageThreadId),
    sendHour: clampInt(o.sendHour, 0, 23, d.sendHour),
    sendMinute: clampInt(o.sendMinute, 0, 59, d.sendMinute),
    skipSunday: typeof o.skipSunday === "boolean" ? o.skipSunday : d.skipSunday,
    sheetNameMode: normSheetMode(o.sheetNameMode),
    dateMode: normDateMode(o.dateMode),
    includeVacantSlots: typeof o.includeVacantSlots === "boolean" ? o.includeVacantSlots : d.includeVacantSlots,
    includeHelperSheets: typeof o.includeHelperSheets === "boolean" ? o.includeHelperSheets : d.includeHelperSheets,
    includeWebLink: typeof o.includeWebLink === "boolean" ? o.includeWebLink : d.includeWebLink,
    shareTtlHours: clampInt(o.shareTtlHours, 1, 720, d.shareTtlHours),
    publicWebUrl: cleanStr(o.publicWebUrl, 300).replace(/\/+$/, ""),
    shareTokenVersion: clampInt(o.shareTokenVersion, 1, 1_000_000_000, d.shareTokenVersion),
    captionTemplate: cleanStr(o.captionTemplate, 600),
    lastSentDate: nullableStr(o.lastSentDate, 16),
    lastSentAt: nullableStr(o.lastSentAt, 40),
    lastError: nullableStr(o.lastError, 500),
    lastMessageId: nullablePosInt(o.lastMessageId)
  };
}

export function mergeResTelegramSettings(
  prev: ResTelegramSettingsStored,
  patch: ResTelegramSettingsPatch
): ResTelegramSettingsStored {
  const next: ResTelegramSettingsStored = { ...prev };
  if (patch.enabled !== undefined) next.enabled = patch.enabled;
  if (patch.clearBotToken) next.botToken = "";
  else if (patch.botToken !== undefined && patch.botToken.trim() !== "") {
    next.botToken = patch.botToken.trim().slice(0, 200);
  }
  if (patch.chatId !== undefined) next.chatId = patch.chatId.trim().slice(0, 128);
  if (patch.messageThreadId !== undefined) next.messageThreadId = nullablePosInt(patch.messageThreadId);
  if (patch.sendHour !== undefined) next.sendHour = clampInt(patch.sendHour, 0, 23, prev.sendHour);
  if (patch.sendMinute !== undefined) next.sendMinute = clampInt(patch.sendMinute, 0, 59, prev.sendMinute);
  if (patch.skipSunday !== undefined) next.skipSunday = patch.skipSunday;
  if (patch.sheetNameMode !== undefined) next.sheetNameMode = normSheetMode(patch.sheetNameMode);
  if (patch.dateMode !== undefined) next.dateMode = normDateMode(patch.dateMode);
  if (patch.includeVacantSlots !== undefined) next.includeVacantSlots = patch.includeVacantSlots;
  if (patch.includeHelperSheets !== undefined) next.includeHelperSheets = patch.includeHelperSheets;
  if (patch.includeWebLink !== undefined) next.includeWebLink = patch.includeWebLink;
  if (patch.shareTtlHours !== undefined) next.shareTtlHours = clampInt(patch.shareTtlHours, 1, 720, prev.shareTtlHours);
  if (patch.publicWebUrl !== undefined) next.publicWebUrl = patch.publicWebUrl.trim().slice(0, 300).replace(/\/+$/, "");
  if (patch.captionTemplate !== undefined) next.captionTemplate = patch.captionTemplate.trim().slice(0, 600);
  return next;
}

export function toResTelegramSettingsDto(
  stored: ResTelegramSettingsStored,
  meta: { hasFallbackBotToken: boolean; hasFallbackChatId: boolean; hasFallbackPublicUrl: boolean; timezone: string }
): ResTelegramSettingsDto {
  const { botToken, ...rest } = stored;
  return {
    ...rest,
    hasBotToken: botToken.length > 0,
    hasFallbackBotToken: meta.hasFallbackBotToken,
    hasFallbackChatId: meta.hasFallbackChatId,
    hasFallbackPublicUrl: meta.hasFallbackPublicUrl,
    timezone: meta.timezone
  };
}

export function resolveResMonthSheetName(year: number, month: number, mode: ResSheetNameMode = "month"): string {
  if (mode === "fixed_noyabr") return "NOYABR_2026";
  const label = UZ_MONTH_SHEETS[month - 1] ?? `OY_${String(month).padStart(2, "0")}`;
  return `${label}_${year}`;
}

export function resolveResReportFilename(year: number, month: number, reportDateYmd: string): string {
  const mm = String(month).padStart(2, "0");
  return `РЕС_${year}_${mm}_ЗП_${reportDateYmd}.xlsx`;
}

/** `now` ning `timeZone` bo'yicha mahalliy qismlari. */
export function localPartsInTimeZone(
  now: Date,
  timeZone: string
): { ymd: string; year: number; month: number; day: number; hour: number; minute: number; isoDow: number } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(now)) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour);
  const minute = Number(map.minute);
  const ymd = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const isoDow = dow === 0 ? 7 : dow; // 1=Mon .. 7=Sun
  return { ymd, year, month, day, hour, minute, isoDow };
}

/** `YYYY-MM-DD` dan `deltaDays` kun siljitish (UTC kalendar). */
export function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Standart hisobot sanasi (`SAVDO!B1` va `KASSA!A2`):
 * `prev_workday` — dushanbada shanba (−2), qolgan kunlari kecha (−1) (asl Excel formulasi).
 */
export function resolveDefaultReportDate(now: Date, timeZone: string, mode: ResDateMode = "prev_workday"): string {
  const p = localPartsInTimeZone(now, timeZone);
  if (mode === "today") return p.ymd;
  const back = p.isoDow === 1 ? 2 : p.isoDow === 7 ? 1 : 1;
  return shiftYmd(p.ymd, -back);
}

export function isValidYmd(s: string | undefined | null): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Cron tekshiruvi: hozir shu tenantga kunlik hisobot yuborilishi kerakmi? */
export function shouldSendResReportNow(
  cfg: ResTelegramSettingsStored,
  now: Date,
  timeZone: string,
  hasBotToken: boolean,
  effectiveChatId: string
): boolean {
  if (!cfg.enabled || !hasBotToken || !effectiveChatId.trim()) return false;
  const p = localPartsInTimeZone(now, timeZone);
  if (cfg.skipSunday && p.isoDow === 7) return false;
  if (cfg.lastSentDate === p.ymd) return false;
  const nowMin = p.hour * 60 + p.minute;
  const targetMin = cfg.sendHour * 60 + cfg.sendMinute;
  return nowMin >= targetMin;
}

/** Mon–Sat (yakshanbasiz) ish kunlari soni (1..endDay). */
export function countMonSatDays(year: number, month: number, upToDay?: number): number {
  const last = upToDay ?? new Date(Date.UTC(year, month, 0)).getUTCDate();
  let count = 0;
  for (let d = 1; d <= last; d++) {
    if (new Date(Date.UTC(year, month - 1, d)).getUTCDay() !== 0) count++;
  }
  return count;
}
