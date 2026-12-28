import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import {
  applyPivotLayoutSelection,
  buildClassicPivotConfig,
  layoutSelectionFromConfig
} from "@/lib/pivot-layout-apply";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export const USER_ACCESS_PIVOT_DEFAULT_FLAT_FIELD_IDS = [
  "created_at",
  "operation_label",
  "actor_display",
  "target_display",
  "action_type_label",
  "entity_type"
] as const;

export const USER_ACCESS_PIVOT_FIELDS: PivotField[] = [
  { id: "id", label: "ИД", dataType: "number" },
  { id: "created_at", label: "ДАТА", dataType: "date" },
  { id: "operation_label", label: "ОПЕРАЦИЯ", dataType: "string" },
  { id: "action_type_label", label: "ТИП ДЕЙСТВИЯ", dataType: "string" },
  { id: "action_type", label: "КОД ДЕЙСТВИЯ", dataType: "string" },
  { id: "entity_type", label: "СУЩНОСТЬ", dataType: "string" },
  { id: "entity_id", label: "ИД СУЩНОСТИ", dataType: "string" },
  { id: "actor_display", label: "ИСПОЛНИТЕЛЬ", dataType: "string" },
  { id: "target_display", label: "ПОЛЬЗОВАТЕЛЬ", dataType: "string" },
  { id: "ip_address", label: "IP", dataType: "string" },
  { id: "device", label: "УСТРОЙСТВО", dataType: "string" }
];

export function buildUserAccessFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(USER_ACCESS_PIVOT_FIELDS.map((f) => f.id));
  const rows = USER_ACCESS_PIVOT_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function buildUserAccessClassicPivotConfig(from?: PivotConfig): PivotConfig {
  return buildClassicPivotConfig(
    from,
    new Set(USER_ACCESS_PIVOT_FIELDS.map((f) => f.id)),
    ["operation_label", "actor_display"],
    { fieldId: "id", aggregation: "COUNT", label: "КОЛ-ВО" }
  );
}

export function applyUserAccessLayoutOptions(from: PivotConfig | undefined, sel: LayoutOptionsSelection) {
  return applyPivotLayoutSelection(
    from,
    sel,
    buildUserAccessFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    }),
    buildUserAccessClassicPivotConfig(from)
  );
}