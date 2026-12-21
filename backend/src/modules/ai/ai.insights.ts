/**
 * AI Assistant — javobdan aniq faktlar va KPI ko‘rsatkichlarini chiqarish (pure).
 *
 * Har bir jadval bo‘yicha: jami, eng yuqori/past qiymat, o‘rtacha, ulush va
 * o‘sish/pasayish. Bu «quruq jadval» o‘rniga foydalanuvchiga tayyor xulosa
 * beradi.
 */
import { money } from "./ai.text";
import { parseNumericCell } from "./ai.charts";
import type { AiInsight, AiInsightTone, AiTableResult } from "./ai.types";

const DATE_LABEL = /^(\d{1,2}[.\-/]\d{1,2}([.\-/]\d{2,4})?|\d{4}-\d{2}-\d{2})$/;
const MONEY_KEY =
  /(sum|amount|price|debt|balance|revenue|cost|total|outstanding|salary|paid|profit|savdo|tushum|qarz|summa|oylik)/i;

function formatValue(value: number, moneyLike: boolean): string {
  if (moneyLike) return money(Math.round(value));
  return Math.round(value).toLocaleString("ru-RU");
}

function percent(part: number, total: number): number {
  if (!total) return 0;
  return (part / total) * 100;
}

function toneForChange(change: number): AiInsightTone {
  if (change > 5) return "good";
  if (change < -5) return "bad";
  return "neutral";
}

/**
 * Bitta jadvaldan 2–4 ta fakt chiqaradi.
 */
export function buildInsightsForTable(table: AiTableResult): AiInsight[] {
  const rows = (table.rows ?? []).filter((row) => row.length >= 2);
  if (rows.length < 2) return [];
  if (/imkoniyatlar|capabilities/i.test(table.title)) return [];

  const columns = table.columns ?? [];
  /* Birinchi matnli ustun — nom. */
  let labelColumn = -1;
  for (let column = 0; column < columns.length; column += 1) {
    const labels = rows.filter((row) => {
      const cell = String(row[column] ?? "").trim();
      return cell && cell !== "—" && parseNumericCell(cell) === undefined;
    }).length;
    if (labels / rows.length >= 0.6) {
      labelColumn = column;
      break;
    }
  }
  if (labelColumn < 0) return [];

  const numericColumns = columns
    .map((_, column) => column)
    .filter((column) => column !== labelColumn)
    .filter(
      (column) =>
        rows.filter((row) => parseNumericCell(row[column] ?? "") !== undefined).length /
          rows.length >=
        0.6
    );
  if (!numericColumns.length) return [];

  const column = numericColumns[0]!;
  const columnName = columns[column] ?? "Qiymat";
  const moneyLike =
    MONEY_KEY.test(columnName) ||
    rows.some((row) => /(so'm|so‘m|сум|uzs)/i.test(String(row[column] ?? "")));
  const points = rows
    .map((row) => ({
      label: String(row[labelColumn] ?? "—").trim() || "—",
      value: parseNumericCell(row[column] ?? "")
    }))
    .filter((point): point is { label: string; value: number } => point.value !== undefined);
  if (points.length < 2) return [];

  const total = points.reduce((sum, point) => sum + point.value, 0);
  const average = total / points.length;
  const sorted = [...points].sort((a, b) => b.value - a.value);
  const top = sorted[0]!;
  const bottom = sorted[sorted.length - 1]!;
  /* «Ko‘rsatkich / Qiymat» jadvalida yig‘indi ma’nosiz — faqat eng kattasi. */
  const isMetricsTable = /^(ko['‘’]rsatkich|показател|metric|parametr)/i.test(
    columns[labelColumn] ?? ""
  );
  if (isMetricsTable) {
    return [
      {
        label: "Eng katta ko‘rsatkich",
        value: `${top.label} — ${formatValue(top.value, moneyLike)}`,
        hint: "ko‘rsatkichlar yig‘indisi hisoblanmaydi",
        tone: "neutral"
      }
    ];
  }

  const insights: AiInsight[] = [
    {
      label: `Jami · ${columnName}`,
      value: formatValue(total, moneyLike),
      hint: `${points.length} ta yozuv`,
      tone: "neutral"
    },
    {
      label: "Eng yuqori",
      value: `${top.label} — ${formatValue(top.value, moneyLike)}`,
      hint: total ? `ulush ${percent(top.value, total).toFixed(1)}%` : undefined,
      tone: "good"
    }
  ];

  if (points.length >= 3) {
    insights.push({
      label: "O‘rtacha",
      value: formatValue(average, moneyLike),
      hint: `eng past: ${bottom.label} — ${formatValue(bottom.value, moneyLike)}`,
      tone: "neutral"
    });
  }

  /* Vaqt qatori bo‘lsa — o‘sish/pasayish. */
  const dated = points.filter((point) => DATE_LABEL.test(point.label));
  if (dated.length >= 4) {
    const half = Math.floor(dated.length / 2);
    const first = dated.slice(0, half).reduce((sum, point) => sum + point.value, 0);
    const second = dated.slice(half).reduce((sum, point) => sum + point.value, 0);
    if (first > 0) {
      const change = ((second - first) / first) * 100;
      insights.push({
        label: "Davr o‘zgarishi",
        value: `${change > 0 ? "+" : ""}${change.toFixed(1)}%`,
        hint: "ikkinchi yarmi birinchisiga nisbatan",
        tone: toneForChange(change)
      });
    }
  }

  return insights.slice(0, 4);
}

/** Barcha jadvallar bo‘yicha jamlangan faktlar (ko‘pi bilan 6 ta). */
export function buildInsights(tables: AiTableResult[] | undefined, max = 6): AiInsight[] {
  if (!tables?.length) return [];
  const out: AiInsight[] = [];
  for (const table of tables) {
    for (const insight of buildInsightsForTable(table)) {
      if (out.length >= max) return out;
      out.push(insight);
    }
  }
  return out;
}
