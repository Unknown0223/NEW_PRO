/** SalesDoc «Data export» — mahsulotsiz oddiy Долг qatori. */

export type SimpleDebtExportRow = {
  dateIso: string | null;
  docNumber: string;
  amount: number;
  comment: string;
  agent: string;
  expeditor: string;
};

export function parseRuDebtAmount(raw: unknown): number {
  const s = String(raw ?? "")
    .replace(/\(сум\)/gi, "")
    .replace(/\s/g, "")
    .replace(/,/g, "")
    .trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function parseRuDotDateToIso(raw: unknown): string | null {
  const t = String(raw ?? "").trim();
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  if (!m) return null;
  const dd = m[1]!.padStart(2, "0");
  const mm = m[2]!.padStart(2, "0");
  const yyyy = m[3]!;
  return `${yyyy}-${mm}-${dd}`;
}

export function parseSimpleDebtTipDoc(raw: unknown): { tip: string; docNumber: string } {
  const t = String(raw ?? "").replace(/\s+/g, " ").trim();
  const m = /\(([^)]+)\)\s*$/.exec(t);
  const docNumber = (m?.[1] ?? "").trim();
  const tip = t.replace(/\([^)]*\)\s*$/, "").trim();
  return { tip, docNumber };
}

export function normalizeSalesDocHtmlComment(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&gt;/gi, ">")
    .replace(/&lt;/gi, "<")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Absolute debt amount for client_expense (musbat). */
export function simpleDebtExpenseAmount(signedDebt: number): number {
  return Math.round(Math.abs(signedDebt) * 100) / 100;
}

export function mapSimpleDebtExportRow(r: Record<string, unknown>): SimpleDebtExportRow | null {
  const { tip, docNumber } = parseSimpleDebtTipDoc(r["Тип"]);
  if (!/долг/i.test(tip) || !docNumber) return null;
  const signed = parseRuDebtAmount(r["Долг"]);
  const amount = simpleDebtExpenseAmount(signed);
  if (amount < 0.01) return null;
  return {
    dateIso: parseRuDotDateToIso(r["Дата"]),
    docNumber,
    amount,
    comment: normalizeSalesDocHtmlComment(r["Комментарии"]),
    agent: String(r["Агент"] ?? "").trim(),
    expeditor: String(r["Экспедитор"] ?? "").trim()
  };
}
