import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export const INVENTORY_DASHBOARD_PIVOT_DEFAULT_FLAT_FIELD_IDS = [
  "inventory_type",
  "equipment_kind",
  "agent_name",
  "region",
  "city",
  "equipment_count",
  "client_count"
] as const;

export const INVENTORY_DASHBOARD_PIVOT_FIELDS: PivotField[] = [
  { id: "inventory_type", label: "ТИП ИНВЕНТАРЯ", dataType: "string" },
  { id: "equipment_kind", label: "ВИД", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "region", label: "ЗОНА", dataType: "string" },
  { id: "district", label: "ОБЛАСТЬ", dataType: "string" },
  { id: "city", label: "ГОРОД", dataType: "string" },
  { id: "equipment_count", label: "ИНВЕНТАРЬ", dataType: "number" },
  { id: "client_count", label: "КЛИЕНТОВ", dataType: "number" }
];

export function buildInventoryDashboardPivotFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(INVENTORY_DASHBOARD_PIVOT_FIELDS.map((f) => f.id));
  const rows = INVENTORY_DASHBOARD_PIVOT_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyInventoryDashboardPivotLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
) {
  void sel;
  return buildInventoryDashboardPivotFlatPivotConfig(from);
}
