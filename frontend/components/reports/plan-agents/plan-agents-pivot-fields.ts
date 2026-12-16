import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import {
  applyPivotLayoutSelection,
  buildClassicPivotConfig,
  layoutSelectionFromConfig
} from "@/lib/pivot-layout-apply";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export const PLAN_AGENTS_PIVOT_DEFAULT_FLAT_FIELD_IDS = [
  "agent_name",
  "trade_direction_name",
  "supervisor_name",
  "branch",
  "month_plan_sum",
  "month_fact_sum",
  "month_execution_pct",
  "today_plan_sum",
  "today_fact_sum",
  "status"
] as const;

export const PLAN_AGENTS_PIVOT_FIELDS: PivotField[] = [
  { id: "agent_id", label: "ИД АГЕНТА", dataType: "number" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "branch", label: "ФИЛИАЛ", dataType: "string" },
  { id: "supervisor_name", label: "СУПЕРВАЙЗЕР", dataType: "string" },
  { id: "trade_direction_name", label: "НАПРАВЛЕНИЕ", dataType: "string" },
  { id: "status", label: "СТАТУС", dataType: "string" },
  { id: "month_plan_sum", label: "ПЛАН МЕСЯЦ", dataType: "number" },
  { id: "month_fact_sum", label: "ФАКТ МЕСЯЦ", dataType: "number" },
  { id: "month_execution_pct", label: "% МЕСЯЦ", dataType: "number" },
  { id: "today_plan_sum", label: "ПЛАН ДЕНЬ", dataType: "number" },
  { id: "today_fact_sum", label: "ФАКТ ДЕНЬ", dataType: "number" },
  { id: "today_execution_pct", label: "% ДЕНЬ", dataType: "number" },
  { id: "today_remaining_sum", label: "ОСТАТОК ДЕНЬ", dataType: "number" },
  { id: "working_days_total", label: "РАБ. ДНЕЙ", dataType: "number" },
  { id: "remaining_working_days", label: "ОСТ. РАБ. ДНЕЙ", dataType: "number" },
  { id: "carry_forward_sum", label: "ПЕРЕНОС", dataType: "number" },
  { id: "surplus_sum", label: "ПЕРЕВЫПОЛНЕНИЕ", dataType: "number" },
  { id: "has_plans", label: "ЕСТЬ ПЛАН", dataType: "string" }
];

export function buildPlanAgentsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(PLAN_AGENTS_PIVOT_FIELDS.map((f) => f.id));
  const rows = PLAN_AGENTS_PIVOT_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
  return flattenConfigZones({
    rows,
    columns: [],
    values: [],
    reportFilters: [],
    filters: [],
    options: {
      showGrandTotal: false,
      showSubtotals: false,
      showColumnTotals: false,
      compactMode: false,
      layoutForm: "flat",
      drillDown: false
    },
    ...base
  });
}

export function selectionFromConfig(config: PivotConfig): LayoutOptionsSelection {
  return layoutSelectionFromConfig(config);
}

export function buildPlanAgentsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  return buildClassicPivotConfig(
    from,
    new Set(PLAN_AGENTS_PIVOT_FIELDS.map((f) => f.id)),
    ["agent_name", "branch"],
    { fieldId: "month_fact_sum", aggregation: "SUM", label: "ФАКТ МЕСЯЦ" }
  );
}

export function applyPlanAgentsLayoutOptions(from: PivotConfig | undefined, sel: LayoutOptionsSelection) {
  return applyPivotLayoutSelection(
    from,
    sel,
    buildPlanAgentsFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    }),
    buildPlanAgentsClassicPivotConfig(from)
  );
}