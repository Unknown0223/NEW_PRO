import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export const EQUIPMENT_PIVOT_DEFAULT_FLAT_FIELD_IDS = [
  "inventory_type",
  "client_name",
  "agent_name",
  "assigned_at",
  "status",
  "serial_number",
  "city"
] as const;

export const EQUIPMENT_PIVOT_FIELDS: PivotField[] = [
  { id: "id", label: "ИД", dataType: "number" },
  { id: "inventory_type", label: "ТИП ИНВЕНТАРЯ", dataType: "string" },
  { id: "equipment_kind", label: "ВИД", dataType: "string" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "client_phone", label: "ТЕЛЕФОН", dataType: "string" },
  { id: "client_address", label: "АДРЕС", dataType: "string" },
  { id: "region", label: "ЗОНА", dataType: "string" },
  { id: "district", label: "ОБЛАСТЬ", dataType: "string" },
  { id: "city", label: "ГОРОД", dataType: "string" },
  { id: "assigned_at", label: "ДАТА ПРИКРЕПЛЕНИЯ", dataType: "date" },
  { id: "removed_at", label: "ДАТА СНЯТИЯ", dataType: "date" },
  { id: "serial_number", label: "СЕРИЙНЫЙ НОМЕР", dataType: "string" },
  { id: "inventory_number", label: "ИНВ. НОМЕР", dataType: "string" },
  { id: "note", label: "КОММЕНТАРИЙ", dataType: "string" },
  { id: "status", label: "СТАТУС", dataType: "string" }
];

export function buildEquipmentPivotFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(EQUIPMENT_PIVOT_FIELDS.map((f) => f.id));
  const rows = EQUIPMENT_PIVOT_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyEquipmentPivotLayoutOptions(from: PivotConfig | undefined, sel: LayoutOptionsSelection) {
  void sel;
  return buildEquipmentPivotFlatPivotConfig(from);
}