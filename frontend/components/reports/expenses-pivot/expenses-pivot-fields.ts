import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const EXPENSES_PIVOT_DEFAULT_FLAT_FIELD_IDS = [
  "expense_date",
  "expense_type",
  "amount",
  "currency",
  "status",
  "agent_name",
  "warehouse_name",
  "note"
] as const;

export const EXPENSES_PIVOT_FIELDS: PivotField[] = [
  { id: "id", label: "ИД", dataType: "number" },
  { id: "expense_type", label: "ТИП", dataType: "string" },
  { id: "expense_date", label: "ДАТА", dataType: "date" },
  { id: "amount", label: "СУММА", dataType: "number" },
  { id: "currency", label: "ВАЛЮТА", dataType: "string" },
  { id: "status", label: "СТАТУС", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" },
  { id: "note", label: "ПРИМЕЧАНИЕ", dataType: "string" },
  { id: "source_type", label: "ИСТОЧНИК", dataType: "string" }
];

export function buildExpensesPivotFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(EXPENSES_PIVOT_FIELDS.map((f) => f.id));
  const rows = EXPENSES_PIVOT_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function selectionFromConfig(config: PivotConfig) {
  void config;
  return {
    layoutForm: "flat" as const,
    grandTotals: "none" as const,
    subtotals: "none" as const
  } satisfies LayoutOptionsSelection;
}

export function applyExpensesPivotLayoutOptions(from: PivotConfig | undefined, sel: LayoutOptionsSelection) {
  void sel;
  return buildExpensesPivotFlatPivotConfig(from);
}

export function buildExpensesPivotClassicPivotConfig(from?: PivotConfig): PivotConfig {
  return buildExpensesPivotFlatPivotConfig(from);
}