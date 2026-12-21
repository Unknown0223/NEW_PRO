/**
 * AI Assistant — jadvaldan diagramma spetsifikatsiyasi yasash (pure).
 *
 * Backend faqat ma’lumot beradi (`labels`, `series`), chizishni frontend
 * bajaradi. Shu sababli bu modul tashqi kutubxonaga bog‘lanmaydi va testda
 * oson tekshiriladi.
 */
import type { AiChart, AiChartKind, AiTableResult } from "./ai.types";

const MONEY_UNIT = /(so'm|so‘m|сум|uzs|rub|₽|\$|usd|eur)/i;
const DATE_LABEL = /^(\d{1,2}[.\-/]\d{1,2}([.\-/]\d{2,4})?|\d{4}-\d{2}-\d{2})$/;
const TREND_HINT = /(trend|dinamika|kunlik|по\s+дням|график|динамик|daily|oylik|неделя|hafta)/i;
const CATEGORY_HINT =
  /(kategoriya|mahsulot|tovar|agent|mijoz|klient|ulush|структура|категор|товар)/i;
const MONEY_KEY =
  /(sum|amount|price|debt|balance|revenue|cost|total|outstanding|salary|paid|profit|savdo|tushum|qarz|summa)/i;

const MAX_POINTS = 12;

/** «1 250 000 so'm» → 1250000; «—» / «Ha» → undefined. */
export function parseNumericCell(cell: string): number | undefined {
  if (cell === null || cell === undefined) return undefined;
  const raw = String(cell).trim();
  if (!raw || raw === "—" || raw === "-") return undefined;
  const cleaned = raw
    .replace(/\u00a0/g, " ")
    .replace(/so['‘’`]m/gi, " ")
    .replace(/(сум|uzs|usd|eur|rub|₽|\$|%|ming|mln|mlrd)/gi, " ")
    .replace(/\s+/g, "")
    .replace(/,/g, ".");
  if (!/^[-+]?\d+(\.\d+)?$/.test(cleaned)) return undefined;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : undefined;
}

/** Ustun «raqamli»mi? Kamida 60% qator son bo‘lishi kerak. */
function numericCoverage(rows: string[][], column: number): number {
  if (!rows.length) return 0;
  let numeric = 0;
  for (const row of rows) {
    if (parseNumericCell(row[column] ?? "") !== undefined) numeric += 1;
  }
  return numeric / rows.length;
}

function labelCoverage(rows: string[][], column: number): number {
  if (!rows.length) return 0;
  let labels = 0;
  for (const row of rows) {
    const cell = String(row[column] ?? "").trim();
    if (cell && cell !== "—" && parseNumericCell(cell) === undefined) labels += 1;
  }
  return labels / rows.length;
}

function looksLikeDateLabel(labels: string[]): boolean {
  if (!labels.length) return false;
  const dated = labels.filter((label) => DATE_LABEL.test(label.trim())).length;
  return dated / labels.length >= 0.6;
}

function chooseKind(input: {
  title: string;
  labels: string[];
  numericColumns: number;
  rowCount: number;
}): AiChartKind {
  if (looksLikeDateLabel(input.labels)) {
    return input.rowCount > 6 ? "area" : "bar";
  }
  if (TREND_HINT.test(input.title)) return "area";
  if (
    input.numericColumns === 1 &&
    input.rowCount >= 2 &&
    input.rowCount <= 8 &&
    CATEGORY_HINT.test(input.title)
  ) {
    return "donut";
  }
  return "bar";
}

function limitsRows<T>(items: T[]): T[] {
  return items.length > MAX_POINTS ? items.slice(0, MAX_POINTS) : items;
}

/**
 * Bitta jadvaldan diagramma yasaydi. Jadval diagrammaga yaroqsiz bo‘lsa
 * (kam qator, son ustuni yo‘q) — `undefined`.
 */
export function buildChartForTable(table: AiTableResult, index = 0): AiChart | undefined {
  const rows = (table.rows ?? []).filter((row) => row.length >= 2);
  if (rows.length < 2 || (table.columns?.length ?? 0) < 2) return undefined;
  if (/imkoniyatlar|capabilities/i.test(table.title)) return undefined;

  const columns = table.columns;
  /* Label ustuni — birinchi «matnli» ustun. */
  let labelColumn = -1;
  for (let column = 0; column < columns.length; column += 1) {
    if (labelCoverage(rows, column) >= 0.6) {
      labelColumn = column;
      break;
    }
  }
  if (labelColumn < 0) return undefined;

  const numericColumns = columns
    .map((_, column) => column)
    .filter((column) => column !== labelColumn && numericCoverage(rows, column) >= 0.6)
    .sort((a, b) => {
      const moneyScore = (column: number) => (MONEY_KEY.test(columns[column] ?? "") ? 1 : 0);
      return moneyScore(b) - moneyScore(a);
    })
    .slice(0, 2);
  if (!numericColumns.length) return undefined;

  const limitedRows = limitsRows(rows);
  const labels = limitedRows.map((row) => String(row[labelColumn] ?? "—").trim() || "—");
  const series = numericColumns.map((column) => ({
    name: columns[column] ?? `Ustun ${column + 1}`,
    values: limitedRows.map((row) => parseNumericCell(row[column] ?? "") ?? 0)
  }));

  const hasMoneyCell = limitedRows.some((row) =>
    MONEY_UNIT.test(String(row[numericColumns[0]!] ?? ""))
  );
  const hasMoneyColumn = MONEY_KEY.test(series[0]?.name ?? "");
  const kind = chooseKind({
    title: table.title,
    labels,
    numericColumns: series.length,
    rowCount: labels.length
  });

  return {
    id: `chart-${index}-${table.title.slice(0, 24)}`,
    kind,
    title: table.title,
    subtitle: table.summary || undefined,
    labels,
    series,
    format: hasMoneyCell || hasMoneyColumn ? "money" : "number"
  };
}

/** Javobdagi barcha jadvallardan diagrammalar yasaydi. */
export function buildCharts(tables: AiTableResult[] | undefined, maxCharts = 2): AiChart[] {
  if (!tables?.length) return [];
  const charts: AiChart[] = [];
  for (let index = 0; index < tables.length; index += 1) {
    if (charts.length >= maxCharts) break;
    const chart = buildChartForTable(tables[index]!, index);
    if (chart) charts.push(chart);
  }
  return charts;
}
