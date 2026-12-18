/**
 * AI Assistant — javobni jadvalga aylantirish (pure).
 *
 * Hech qachon xom obyekt qaytarmaydi: barcha qiymatlar satrga aylantiriladi,
 * maxfiy maydonlar (parol/token/PINFL/INN) olib tashlanadi.
 */
import { money, truncate } from "./ai.text";
import type { AiTableResult, AiChart, AiClarify } from "./ai.types";

const SECRET_KEY = /(password|passwd|token|secret|hash|pinfl|passport|inn|refresh)/i;
const MONEY_KEY = /(sum|amount|price|debt|balance|revenue|cost|total|outstanding|salary|limit|paid|refund|profit)/i;
const DATE_KEY = /(date|_at$|created|updated|paid_at|delivered_at)/i;
const ID_KEY = /(^id$|_id$|number|raqam|sku|code|login)/i;

const COLUMN_LABELS: Record<string, string> = {
  id: "ID",
  number: "Raqam",
  name: "Nomi",
  client_name: "Mijoz",
  client_legal_name: "Yuridik nom",
  client_code: "Mijoz kodi",
  client_id: "Mijoz ID",
  agent_name: "Agent",
  expeditor_name: "Ekspeditor",
  fio: "F.I.SH",
  login: "Login",
  role: "Rol",
  status: "Holat",
  phone: "Telefon",
  sku: "SKU",
  qty: "Miqdor",
  quantity: "Miqdor",
  price: "Narx",
  amount: "Summa",
  total_sum: "Summa",
  outstanding: "Qarz",
  balance: "Balans",
  debt: "Qarz",
  revenue: "Tushum",
  date: "Sana",
  created_at: "Sana",
  paid_at: "To‘lov sanasi",
  payment_type: "To‘lov turi",
  cash_desk_name: "Kassa",
  category: "Kategoriya",
  is_active: "Faol",
  expense_type: "Rasm turi",
  expense_date: "Sana",
  order_count: "Buyurtma",
  payment_sum: "To‘lov",
  return_amount: "Vozvrat",
  net_revenue: "Sof tushum",
  warehouse_name: "Ombor",
  unit: "O‘lchov"
};

export function columnLabel(key: string): string {
  return COLUMN_LABELS[key] ?? key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function isSecretKey(key: string): boolean {
  return SECRET_KEY.test(key);
}

function formatDateCell(value: unknown): string {
  const s = String(value);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  return truncate(s, 24);
}

function cell(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ha" : "Yo‘q";
  if (typeof value === "object") return "—";
  if (MONEY_KEY.test(key) && Number.isFinite(Number(value))) return money(value, "");
  if (DATE_KEY.test(key)) return formatDateCell(value);
  const text = String(value);
  return ID_KEY.test(key) ? truncate(text, 32) : truncate(text, 48);
}

function isPrimitive(value: unknown): boolean {
  return value === null || ["string", "number", "boolean"].includes(typeof value);
}

export function pickRows(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload.filter((row) => row && typeof row === "object") as Array<Record<string, unknown>>;
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;
  const keys = ["data", "rows", "items", "orders", "agents", "clients", "products", "records", "list", "result"];
  for (const key of keys) {
    const value = obj[key];
    if (Array.isArray(value)) return value.filter((row) => row && typeof row === "object") as Array<Record<string, unknown>>;
    if (value && typeof value === "object") {
      const nested = pickRows(value);
      if (nested.length) return nested;
    }
  }
  return [];
}

export function rowTotal(payload: unknown): number | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const obj = payload as Record<string, unknown>;
  const n = Number(obj.total ?? obj.count);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function chooseColumns(rows: Array<Record<string, unknown>>, preferred: string[]): string[] {
  const first = rows[0] ?? {};
  const available = Object.keys(first).filter((key) => !isSecretKey(key) && isPrimitive(first[key]));
  const picked = preferred.filter((key) => available.includes(key));
  const rankedExtra = available
    .filter((key) => !picked.includes(key) && !key.startsWith("_"))
    .sort((a, b) => {
      const score = (key: string) =>
        (MONEY_KEY.test(key) ? 8 : 0) +
        (DATE_KEY.test(key) ? 4 : 0) +
        (/(name|status|type|phone)/i.test(key) ? 2 : 0) -
        (ID_KEY.test(key) ? 3 : 0);
      return score(b) - score(a);
    });
  const result = [...picked, ...rankedExtra].slice(0, 6);
  return result.length ? result : available.slice(0, 4);
}

export type GenericTableOptions = {
  title: string;
  summary?: string;
  preferred?: string[];
  maxRows?: number;
  source?: string;
  /** `true` bo‘lsa — ustunlar `COLUMN_LABELS` yorliklari bilan qaytariladi. */
  labels?: boolean;
};

/** Universal jadval: har qanday `{data: [...]}` javobi uchun. */
export function genericTable(payload: unknown, opts: GenericTableOptions): AiTableResult {
  const rows = pickRows(payload);
  const maxRows = Math.max(1, opts.maxRows ?? 50);
  const total = rowTotal(payload);
  if (!rows.length) {
    return { title: opts.title, summary: opts.summary ?? "Yozuv topilmadi", columns: [], rows: [], source: opts.source };
  }
  const columns = chooseColumns(rows, opts.preferred ?? []);
  const shown = rows.slice(0, maxRows);
  const summary = opts.summary ?? `${total ?? rows.length} ta yozuv`;
  return {
    title: opts.title,
    summary,
    columns: opts.labels ? columns.map(columnLabel) : columns,
    rows: shown.map((row) => columns.map((key) => cell(key, row[key]))),
    source: opts.source,
    truncated: rows.length > shown.length
  };
}

/** Kalit-qiymat ko‘rinishidagi obyekt → metrikalar jadvali. */
export function metricsTable(
  payload: unknown,
  opts: { title: string; keys: Array<{ key: string; label: string; money?: boolean }>; summary?: string; source?: string }
): AiTableResult {
  const obj = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const rows = opts.keys
    .filter((item) => obj[item.key] !== undefined)
    .map((item) => [item.label, item.money ? money(obj[item.key], "") : cell(item.key, obj[item.key])] as string[]);
  return {
    title: opts.title,
    summary: opts.summary ?? "",
    columns: ["Ko‘rsatkich", "Qiymat"],
    rows,
    source: opts.source
  };
}

export type TableInput = {
  title: string;
  summary: string;
  /** Ustun kalitlari (formatlash uchun: summa, sana va h.k.). */
  keys: string[];
  /** Ko‘rsatiladigan ustun sarlavhalari. */
  columns?: string[];
  rows: unknown[][];
  maxRows?: number;
  source?: string;
};

/** Tayyor qatorlarni xavfsiz jadvalga aylantiradi (limit + format + redaction). */
export function table(input: TableInput): AiTableResult {
  const maxRows = Math.max(1, input.maxRows ?? 50);
  const shown = input.rows.slice(0, maxRows);
  return {
    title: input.title,
    summary: input.summary,
    columns: input.columns ?? input.keys,
    rows: shown.map((row) => row.map((value, index) => cell(input.keys[index] ?? "", value))),
    source: input.source,
    truncated: input.rows.length > shown.length
  };
}

/** Erkin matnli jadval (qiymatlar allaqachon formatlangan). */
export function rawTable(input: {
  title: string;
  summary: string;
  columns: string[];
  rows: string[][];
  maxRows?: number;
  source?: string;
}): AiTableResult {
  const maxRows = Math.max(1, input.maxRows ?? 50);
  return {
    title: input.title,
    summary: input.summary,
    columns: input.columns,
    rows: input.rows.slice(0, maxRows),
    source: input.source,
    truncated: input.rows.length > maxRows
  };
}

/** Satrlardan `{jadval matni}` — eksport uchun. */
export function mergeTables(tables: AiTableResult[]): { columns: string[]; rows: string[][] } {
  const columns: string[] = [];
  for (const item of tables) {
    for (const column of item.columns) {
      if (!columns.includes(column)) columns.push(column);
    }
  }
  const rows: string[][] = [];
  for (const item of tables) {
    for (const row of item.rows) {
      const mapped = columns.map((column) => {
        const index = item.columns.indexOf(column);
        return index >= 0 ? row[index] ?? "" : "";
      });
      rows.push(mapped);
    }
  }
  return { columns, rows };
}

// ─── Statistika va diagrammalar (jadvaldan avtomatik) ───

const NUMERIC_STRIP = /[\s\u00a0']/g;

/** «150 000» / «1 250,5» / «42%» → son; emas bo‘lsa undefined. */
function parseNumericCell(value: string): number | undefined {
  const raw = value.replace(NUMERIC_STRIP, "").replace(/[^0-9.,-]/g, "");
  if (!raw || !/[0-9]/.test(raw)) return undefined;
  // «1.250,5» (evropa) yoki «1,250.5» (ingliz) — oxirgi separator kasr bo‘ladi.
  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  let normalized = raw;
  if (lastComma > lastDot) normalized = raw.replace(/\./g, "").replace(",", ".");
  else if (lastDot > lastComma && lastComma >= 0) normalized = raw.replace(/,/g, "");
  else if (lastComma >= 0) {
    const parts = raw.split(",");
    normalized = parts.length === 2 && parts[1]!.length !== 3 ? raw.replace(",", ".") : raw.replace(/,/g, "");
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : undefined;
}

function isDateLabel(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) || /^\d{2}\.\d{2}(\.\d{2,4})?$/.test(value);
}

/**
 * Jadvaldan tez statistika: yozuvlar soni, raqamli ustunlar uchun
 * jami / o‘rtacha / eng katta / eng kichik.
 */
export function statsFromTable(table: Pick<AiTableResult, "columns" | "rows">): Array<[string, string]> {
  const stats: Array<[string, string]> = [["Yozuvlar", String(table.rows.length)]];
  if (!table.rows.length) return stats;
  for (let ci = 0; ci < table.columns.length; ci += 1) {
    const values: number[] = [];
    for (const row of table.rows) {
      const n = parseNumericCell(String(row[ci] ?? ""));
      if (n !== undefined) values.push(n);
    }
    if (values.length < Math.max(2, Math.ceil(table.rows.length * 0.6))) continue;
    const label = table.columns[ci]!;
    const sum = values.reduce((a, b) => a + b, 0);
    const max = Math.max(...values);
    stats.push([`${label} · jami`, money(sum, "")]);
    stats.push([`${label} · o‘rtacha`, money(Math.round(sum / values.length), "")]);
    if (max !== sum) stats.push([`${label} · eng katta`, money(max, "")]);
  }
  return stats.slice(0, 8);
}

/**
 * Jadvaldan diagramma yasash:
 *  - birinchi ustun (sana / kategoriya) → X o‘qi (labels)
 *  - raqamli ustunlar → series
 *  - sana ustuni bo‘lsa → line, aks holda → bar (top 10)
 * Mos kelmasa → undefined.
 */
export function chartsFromTable(
  table: Pick<AiTableResult, "title" | "columns" | "rows">,
  opts: { maxLabels?: number; maxSeries?: number } = {}
): AiChart | undefined {
  const { columns, rows } = table;
  if (rows.length < 2 || columns.length < 2) return undefined;
  const maxLabels = opts.maxLabels ?? 30;
  const maxSeries = opts.maxSeries ?? 3;

  // Raqamli ustunlarni aniqlash (qatorlarning ≥60% parse bo‘lsa).
  const numericCols: number[] = [];
  for (let ci = 1; ci < columns.length; ci += 1) {
    let ok = 0;
    for (const row of rows) {
      if (parseNumericCell(String(row[ci] ?? "")) !== undefined) ok += 1;
    }
    if (ok >= Math.ceil(rows.length * 0.6)) numericCols.push(ci);
  }
  if (!numericCols.length) return undefined;

  const labelIsDate = isDateLabel(String(rows[0]?.[0] ?? ""));
  const sorted = labelIsDate ? rows.slice().sort((a, b) => String(a[0]).localeCompare(String(b[0]))) : rows;
  const shown = sorted.slice(0, maxLabels);
  const labels = shown.map((r) => {
    const raw = String(r[0] ?? "");
    // YYYY-MM-DD → DD.MM
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return iso ? `${iso[3]}.${iso[2]}` : truncate(raw, 14);
  });

  const series = numericCols.slice(0, maxSeries).map((ci) => ({
    name: columns[ci]!,
    values: shown.map((r) => parseNumericCell(String(r[ci] ?? "")) ?? 0)
  }));

  return {
    kind: labelIsDate ? "line" : "bar",
    title: table.title,
    labels,
    series
  };
}
