/**
 * Ruling: agent × month KPI overview (GET /plans/daily-kpi overview grain).
 */
import { prisma } from "../../config/database";
import type { DailyKpiOverviewQuery } from "../plans/plans.daily-kpi.schema";
import { getDailyKpiOverview } from "../plans/plans.daily-kpi.service";
import { planAgentStatusLabel } from "./pivot-display-labels.pure";

export const PLAN_AGENTS_PIVOT_DATASET_CAP = 5000;

export const PLAN_AGENTS_PIVOT_FIELDS = [
  { id: "agent_id", label: "ИД АГЕНТА", dataType: "number" as const },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" as const },
  { id: "branch", label: "ФИЛИАЛ", dataType: "string" as const },
  { id: "supervisor_name", label: "СУПЕРВАЙЗЕР", dataType: "string" as const },
  { id: "trade_direction_name", label: "НАПРАВЛЕНИЕ", dataType: "string" as const },
  { id: "status", label: "СТАТУС", dataType: "string" as const },
  { id: "month_plan_sum", label: "ПЛАН МЕСЯЦ", dataType: "number" as const },
  { id: "month_fact_sum", label: "ФАКТ МЕСЯЦ", dataType: "number" as const },
  { id: "month_execution_pct", label: "% МЕСЯЦ", dataType: "number" as const },
  { id: "today_plan_sum", label: "ПЛАН ДЕНЬ", dataType: "number" as const },
  { id: "today_fact_sum", label: "ФАКТ ДЕНЬ", dataType: "number" as const },
  { id: "today_execution_pct", label: "% ДЕНЬ", dataType: "number" as const },
  { id: "today_remaining_sum", label: "ОСТАТОК ДЕНЬ", dataType: "number" as const },
  { id: "working_days_total", label: "РАБ. ДНЕЙ", dataType: "number" as const },
  { id: "remaining_working_days", label: "ОСТ. РАБ. ДНЕЙ", dataType: "number" as const },
  { id: "carry_forward_sum", label: "ПЕРЕНОС", dataType: "number" as const },
  { id: "surplus_sum", label: "ПЕРЕВЫПОЛНЕНИЕ", dataType: "number" as const },
  { id: "has_plans", label: "ЕСТЬ ПЛАН", dataType: "string" as const }
];

export async function getPlanAgentsPivotDataset(
  tenantId: number,
  query: DailyKpiOverviewQuery,
  allowedAgentIds: number[] | null
) {
  const overview = await getDailyKpiOverview(tenantId, query, allowedAgentIds);
  const slice = overview.agents.slice(0, PLAN_AGENTS_PIVOT_DATASET_CAP);
  const truncated = overview.agents.length > slice.length;
  const rows = slice.map((a) => ({
    agent_id: a.agent_id,
    agent_name: a.name,
    branch: a.branch ?? "",
    supervisor_name: a.supervisor_name ?? "",
    trade_direction_name: a.trade_direction_name ?? "",
    status: planAgentStatusLabel(a.status),
    month_plan_sum: a.month_plan_sum,
    month_fact_sum: a.month_fact_sum,
    month_execution_pct: a.month_execution_pct,
    today_plan_sum: a.today_plan_sum,
    today_fact_sum: a.today_fact_sum,
    today_execution_pct: a.today_execution_pct,
    today_remaining_sum: a.today_remaining_sum,
    working_days_total: a.working_days_total,
    remaining_working_days: a.remaining_working_days,
    carry_forward_sum: a.carry_forward_sum,
    surplus_sum: a.surplus_sum,
    has_plans: a.has_plans ? "Да" : "Нет"
  }));
  return {
    fields: PLAN_AGENTS_PIVOT_FIELDS,
    rows,
    total: overview.agents.length,
    truncated,
    period: overview.period
  };
}

export async function getPlanAgentsPivotFilterOptions(tenantId: number) {
  const directions = await prisma.tradeDirection.findMany({
    where: { tenant_id: tenantId, is_active: true },
    orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    select: { id: true, name: true }
  });
  return {
    directions: directions.map((d) => ({ value: String(d.id), label: d.name })),
    supervisors: [] as { value: string; label: string }[],
    agents: [] as { value: string; label: string }[],
    branches: [] as { value: string; label: string }[]
  };
}