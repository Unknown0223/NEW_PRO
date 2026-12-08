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

export function mapDetailOrderStatus(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (t.startsWith("доставл")) return "delivered";
  if (t.startsWith("отмен")) return "cancelled";
  if (t.startsWith("возврат")) return "returned";
  if (t.startsWith("отгруж")) return "shipped";
  if (t.startsWith("нов")) return "new";
  return "delivered";
}

export function mapDetailPriceType(raw: string): string {
  const t = raw.trim();
  const low = t.toLowerCase();
  if (low === "naxt" || low === "naxt_b" || low === "naxt b") return "1";
  if (low === "terminal") return "D0_3";
  if (
    low.startsWith("консигнация") ||
    low === "eski qarz" ||
    /qarzdorlik/i.test(t) ||
    low === "консигнация_4"
  ) {
    return "D0_2";
  }
  if (low === "ruchnoy") return "1";
  return t || "1";
}

export function isConsignmentPriceType(priceTypeKey: string): boolean {
  return priceTypeKey.trim().toUpperCase() === "D0_2";
}

/** Tip/sena kaliti → to‘lov usuli id. */
export function paymentMethodRefForPriceType(priceTypeKey: string): string {
  const k = priceTypeKey.trim().toUpperCase();
  if (k === "D0_2") return "pm-perechisleniye";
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

export function parsePayDate(raw: string): Date | null {
  const t = raw.trim();
  const m = t.match(/^(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi, ss] = m;
  const clock = hh ? `${hh}:${mi ?? "00"}:${ss ?? "00"}` : "06:00:00";
  const dt = new Date(`${yyyy}-${mm}-${dd}T${clock}+05:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function paymentTypeFromExcel(raw: string): string {
  const t = raw.trim();
  if (!t) return "Naxt";
  if (/qarzdorlik/i.test(t)) return "Qarzdorlik 2025";
  if (/^naxt\s*b$/i.test(t) || t === "Naxt_B") return "Naxt B";
  if (/^terminal$/i.test(t)) return "Terminal";
  if (/консигнация/i.test(t)) return "Консигнация";
  if (/^naxt$/i.test(t)) return "Naxt";
  return t;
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
