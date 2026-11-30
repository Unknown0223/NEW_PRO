import { hasKpiMetricValue } from "@/lib/payroll/payroll-record-dialog.logic";

export type ArticleCalcStep = {
  key: string;
  label: string;
  value: number | string;
  tone?: "muted" | "strong" | "success";
};

/** Дорожные / Ноллаш va boshqa maqolalar uchun kichik hisob qadamlari. */
export function buildArticleCalcSteps(input: {
  itemId: number;
  amount: number;
  formula: string | null | undefined;
  planDays?: number | null;
  workedDays?: number | null;
  itemParts?: Record<string, number> | null;
}): ArticleCalcStep[] {
  const steps: ArticleCalcStep[] = [];
  const fullRaw = input.itemParts?.[String(input.itemId)];
  const full = hasKpiMetricValue(fullRaw) ? Number(fullRaw) : null;
  const plan = hasKpiMetricValue(input.planDays) ? Number(input.planDays) : null;
  const worked = input.workedDays != null && Number.isFinite(input.workedDays) ? Number(input.workedDays) : null;

  if (full != null) steps.push({ key: "full", label: "Полная сумма", value: full, tone: "strong" });
  if (plan != null) steps.push({ key: "plan", label: "Рабочих дней (план)", value: plan });
  if (worked != null) steps.push({ key: "worked", label: "Отработано", value: worked });
  if (full != null && plan != null && plan > 0 && worked != null) {
    steps.push({ key: "daily", label: "За 1 день", value: full / plan, tone: "muted" });
    steps.push({ key: "expr", label: "Расчёт", value: `${full} ÷ ${plan} × ${worked}`, tone: "muted" });
  }
  if (input.formula?.trim()) {
    steps.push({ key: "formula", label: "Формула", value: input.formula.trim(), tone: "muted" });
  }
  steps.push({ key: "result", label: "Итого начислено", value: input.amount, tone: "success" });
  return steps;
}
