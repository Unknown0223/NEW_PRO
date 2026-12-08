/** Andijon batafsil savdo / to‘lov Excel → lokal mapping (sof). */

const MONTH: Record<string, number> = {
  январь: 1,
  февраль: 2,
  март: 3,
  апрель: 4,
  май: 5,
  июнь: 6,
  июль: 7,
  август: 8,
  сентябрь: 9,
  октябрь: 10,
  ноябрь: 11,
  декабрь: 12
};

export function excelCell(raw: unknown): string {
  const t = String(raw ?? "").trim();
  if (!t || t === "-" || t.toLowerCase() === "(blank)") return "";
  return t;
}

export function bareSalesDocClientCode(raw: string | null | undefined): string {
  return String(raw ?? "")
    .trim()
    .replace(/^f[0-9]+-/i, "");
}

export function mapDetailOrderType(raw: string): "order" | "return" {
  return /возврат/i.test(raw.trim()) ? "return" : "order";
}

/**
 * SD kartada ko‘rinmaydigan nol-summali «Заказ» (masalan faqat 0 so‘mlik qatorlar).
 * Importga kiritilmasin — SA da ortiqcha `qq_d0_*` va bo‘sh Долг chiqmasin.
 */
export function shouldSkipZeroSumDetailOrder(input: {
  orderType: string;
  totalSum: number;
}): boolean {
  if (input.orderType !== "order") return false;
  return !Number.isFinite(input.totalSum) || Math.abs(input.totalSum) < 0.005;
}

export function mapDetailOrderStatus(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (t.startsWith("доставл")) return "delivered";
  if (t.startsWith("отмен")) return "cancelled";
  if (t.startsWith("возврат")) return "returned";
  if (t.startsWith("отгруж")) return "shipped";
  if (t.startsWith("нов")) return "new";
  return "delivered";
}

/**
 * Andijon detail import: savdo tip/sena → lokal.
 * SD dagi Консигнация* / Eski qarz / Qarzdorlik ham SA da **Naxt** (`1`) —
 * alohida D0_2 kartochka va «Qarzdorlik 2025» usuli chalkashtirmasin.
 */
export function mapDetailPriceType(raw: string): string {
  const t = raw.trim();
  const low = t.toLowerCase();
  if (low === "terminal") return "D0_3";
  if (
    low === "naxt" ||
    low === "naxt_b" ||
    low === "naxt b" ||
    low === "ruchnoy" ||
    low.startsWith("консигнация") ||
    low === "eski qarz" ||
    /qarzdorlik/i.test(t)
  ) {
    return "1";
  }
  return t || "1";
}

export function isConsignmentPriceType(priceTypeKey: string): boolean {
  const k = priceTypeKey.trim().toUpperCase();
  return k === "D0_2" || k === "D0_19";
}

/** Tip/sena kaliti → to‘lov usuli id. */
export function paymentMethodRefForPriceType(priceTypeKey: string): string {
  const k = priceTypeKey.trim().toUpperCase();
  if (k === "D0_2" || k === "D0_19") return "pm-perechisleniye";
  if (k === "D0_3") return "pm-terminal";
  return "pm-naxt";
}

export function parseRuMonthParts(
  year: string,
  day: string,
  monthName: string
): Date | null {
  const y = Number(year);
  const d = Number(day);
  const m = MONTH[monthName.trim().toLowerCase()];
  if (!Number.isFinite(y) || !Number.isFinite(d) || !m) return null;
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}T06:00:00+05:00`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * SD mijoz balansida yetkazilgan zakaz sanasi — Дата доставки (yo‘q bo‘lsa отгрузка, so‘ng заявка).
 * d0_9222: ariza 10.11, yetkazish 12.11 → ledgerda 12.11.
 */
export function resolveDetailOrderAt(parts: {
  appYear: string;
  appDay: string;
  appMonth: string;
  deliveryYear?: string;
  deliveryDay?: string;
  deliveryMonth?: string;
  shipYear?: string;
  shipDay?: string;
  shipMonth?: string;
}): Date {
  return (
    parseRuMonthParts(
      parts.deliveryYear ?? "",
      parts.deliveryDay ?? "",
      parts.deliveryMonth ?? ""
    ) ??
    parseRuMonthParts(parts.shipYear ?? "", parts.shipDay ?? "", parts.shipMonth ?? "") ??
    parseRuMonthParts(parts.appYear, parts.appDay, parts.appMonth) ??
    new Date("2000-01-01T06:00:00+05:00")
  );
}

export function parsePayDate(raw: string): Date | null {
  const t = raw.trim();
  const m = t.match(/^(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi, ss] = m;
  const clock = hh ? `${hh}:${mi ?? "00"}:${ss ?? "00"}` : "06:00:00";
  const dt = new Date(`${yyyy}-${mm}-${dd}T${clock}+05:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/** Asia/Tashkent yil-oy-kun + soat (ledger sanasi uchun). */
export function tashkentDateParts(d: Date): {
  y: string;
  m: string;
  day: string;
  hh: string;
  mi: string;
  ss: string;
} {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(d)) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  return {
    y: map.year!,
    m: map.month!,
    day: map.day!,
    hh: map.hour === "24" ? "00" : map.hour!,
    mi: map.minute!,
    ss: map.second!
  };
}

/**
 * SalesDoc Data export: `Дата оплаты` kuni + `Дата создания записи` soati → paid_at.
 * Shu bilan SD jadval sanasi/ketma-ketligi mos keladi (yaratilgan sana emas).
 */
export function resolveDetailPaymentAt(paidRaw: string, createdRaw: string): Date | null {
  const paid = parsePayDate(paidRaw);
  const created = parsePayDate(createdRaw);
  if (!paid && !created) return null;
  if (!paid) return created;
  if (!created) return paid;
  const day = tashkentDateParts(paid);
  const clock = tashkentDateParts(created);
  const dt = new Date(
    `${day.y}-${day.m}-${day.day}T${clock.hh}:${clock.mi}:${clock.ss}+05:00`
  );
  return Number.isNaN(dt.getTime()) ? paid : dt;
}

export function paymentTypeFromExcel(raw: string): string {
  const t = raw.trim();
  if (!t) return "Naxt";
  if (/^terminal$/i.test(t)) return "Terminal";
  if (/^naxt\s*b$/i.test(t) || t === "Naxt_B") return "Naxt B";
  // Qarzdorlik / Консигнация → Naxt (savdo tip/sena bilan bir xil siyosat)
  if (/qarzdorlik/i.test(t) || /консигнация/i.test(t) || /^naxt$/i.test(t)) return "Naxt";
  return t;
}

/** Qoqon: Qarzdorlik / Консигнация → Перечисление (Andijon Naxt siyosatidan farq). */
export function mapQoqonDetailPriceType(raw: string): string {
  const t = raw.trim();
  const low = t.toLowerCase();
  if (low === "terminal") return "D0_3";
  if (/qarzdorlik/i.test(t) || low === "eski qarz") return "D0_2";
  if (low.startsWith("консигнация") || low.startsWith("konsignatsiya")) return "D0_19";
  if (
    low === "naxt" ||
    low === "naxt_b" ||
    low === "naxt b" ||
    low === "ruchnoy" ||
    low === "naxt_b"
  ) {
    return "1";
  }
  return t || "1";
}

export function paymentMethodRefForQoqonPriceType(priceTypeKey: string): string {
  const k = priceTypeKey.trim().toUpperCase();
  if (k === "D0_2" || k === "D0_19") return "pm-perechisleniye";
  if (k === "D0_3") return "pm-terminal";
  return "pm-naxt";
}

export function isQoqonDebtOrConsignmentPay(raw: string): boolean {
  return /qarzdorlik|консигнация|konsignatsiya|eski\s*qarz/i.test(raw.trim());
}

export function qoqonPaymentTypeFromExcel(raw: string): string {
  const t = raw.trim();
  if (!t) return "Naxt";
  if (/^terminal$/i.test(t)) return "Terminal";
  if (/^naxt\s*b$/i.test(t) || t === "Naxt_B") return "Naxt B";
  if (isQoqonDebtOrConsignmentPay(t)) return "Перечисление";
  if (/^naxt$/i.test(t) || /^перечисление$/i.test(t) || /^perechisl/i.test(t)) {
    if (/^перечисление$/i.test(t) || /^perechisl/i.test(t)) return "Перечисление";
    return "Naxt";
  }
  return t;
}

/** Izoh: «Qarzdorlik 2025» / «Консигнация» + Excel kommenti. */
export function qoqonPaymentNote(opts: {
  paymentTypeRaw: string;
  tip?: string;
  excelComment?: string;
}): string | null {
  const blob = `${opts.paymentTypeRaw || ""} ${opts.tip || ""}`;
  const parts: string[] = [];
  if (/qarzdorlik|eski\s*qarz/i.test(blob)) parts.push("Qarzdorlik 2025");
  else if (/консигнация|konsignatsiya/i.test(blob)) parts.push("Консигнация");
  const excel = decodeHtmlEntities(String(opts.excelComment ?? "").trim());
  if (excel) parts.push(excel);
  return parts.length ? parts.join(" | ") : null;
}

export function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&gt;/gi, ">")
    .replace(/&lt;/gi, "<")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'");
}

export function monthEndDue(createdAt: Date): Date {
  const y = createdAt.getUTCFullYear();
  const m = createdAt.getUTCMonth();
  // createdAt +05 ga yaqin; oyning oxiri 06:00 +05
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const mm = String(m + 1).padStart(2, "0");
  return new Date(`${y}-${mm}-${String(last).padStart(2, "0")}T06:00:00+05:00`);
}

export type DetailClientSeed = {
  clientCode: string;
  name: string;
  agentCode: string;
  address: string;
  region: string;
  inn: string;
};

/** Detail import: bir xil kodli kartochkalar ichidan qaysi id ga yozish. */
export type DetailClientRef = {
  id: number;
  client_code: string | null;
  warehouse_id: number | null;
  merged_into_client_id?: number | null;
  is_active?: boolean | null;
};

/** Yuqori ball = afzal: unmerged → active → kerakli ombor → kichik id. */
export function detailClientPreferenceScore(
  c: DetailClientRef,
  preferredWarehouseId: number
): number {
  let s = 0;
  if (c.merged_into_client_id == null) s += 8;
  if (c.is_active !== false) s += 4;
  if (c.warehouse_id === preferredWarehouseId) s += 2;
  return s;
}

export function compareDetailClientPreference(
  a: DetailClientRef,
  b: DetailClientRef,
  preferredWarehouseId: number
): number {
  const d =
    detailClientPreferenceScore(b, preferredWarehouseId) -
    detailClientPreferenceScore(a, preferredWarehouseId);
  if (d !== 0) return d;
  return a.id - b.id;
}

/**
 * Kod → mijoz id. Bir xil kodda merge qilingan dublikat bo‘lsa,
 * tirik (unmerged) kartochka tanlanadi — aks holda ledger «o‘lik» id da qoladi.
 */
export function buildDetailClientCodeMap(
  clients: readonly DetailClientRef[],
  preferredWarehouseId: number
): Map<string, number> {
  const ranked = [...clients].sort((a, b) =>
    compareDetailClientPreference(a, b, preferredWarehouseId)
  );
  const map = new Map<string, number>();
  for (const c of ranked) {
    const code = (c.client_code ?? "").trim();
    if (!code) continue;
    if (!map.has(code)) map.set(code, c.id);
    const bare = bareSalesDocClientCode(code);
    if (bare && !map.has(bare)) map.set(bare, c.id);
  }
  return map;
}

/** Excel qatorlaridan noyob mijoz urug‘lari (bare client_code). */
export function collectDetailClientSeeds(
  lines: ReadonlyArray<{
    clientBare: string;
    clientName?: string;
    agentCode?: string;
    address?: string;
    region?: string;
    inn?: string;
  }>
): DetailClientSeed[] {
  const map = new Map<string, DetailClientSeed>();
  for (const line of lines) {
    const code = bareSalesDocClientCode(line.clientBare || "").slice(0, 32);
    if (!code) continue;
    const prev = map.get(code);
    if (!prev) {
      map.set(code, {
        clientCode: code,
        name: (line.clientName ?? "").trim() || code,
        agentCode: (line.agentCode ?? "").trim(),
        address: (line.address ?? "").trim(),
        region: (line.region ?? "").trim() || "Andijon",
        inn: (line.inn ?? "").trim()
      });
      continue;
    }
    const n = (line.clientName ?? "").trim();
    if (n && (prev.name === code || n.length > prev.name.length)) prev.name = n;
    if (!prev.agentCode && line.agentCode) prev.agentCode = line.agentCode.trim();
    if (!prev.address && line.address) prev.address = line.address.trim();
    if (!prev.inn && line.inn) prev.inn = line.inn.trim();
  }
  return [...map.values()];
}
