import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const INVENTORY_DEFAULT_FLAT_FIELD_IDS = [
  "client_id",
  "client_name",
  "phone",
  "address",
  "city",
  "agent_name",
  "supervisor_name",
  "inventory_types",
  "equipment_count",
  "order_count",
  "qty",
  "amount"
] as const;

export const INVENTORY_PIVOT_FIELDS: PivotField[] = [
  { id: "client_id", label: "ИД КЛИЕНТА", dataType: "number" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "phone", label: "ТЕЛЕФОН", dataType: "string" },
  { id: "address", label: "АДРЕС", dataType: "string" },
  { id: "city", label: "ГОРОД", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "supervisor_name", label: "СУПЕРВАЙЗЕР", dataType: "string" },
  { id: "inventory_types", label: "ТИП ИНВЕНТАРЯ", dataType: "string" },
  { id: "equipment_count", label: "ИНВЕНТАРЬ", dataType: "number" },
  { id: "order_count", label: "ЗАКАЗОВ", dataType: "number" },
  { id: "qty", label: "КОЛ-ВО", dataType: "number" },
  { id: "amount", label: "СУММА", dataType: "number" }
];

export function buildInventoryFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(INVENTORY_PIVOT_FIELDS.map((f) => f.id));
  const rows = INVENTORY_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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
  const layout = resolveLayoutForm(config.options);
  return {
    layoutForm: layout,
    grandTotals:
      !config.options.showGrandTotal && !config.options.showColumnTotals
        ? "none"
        : config.options.showGrandTotal && config.options.showColumnTotals
          ? "both"
          : config.options.showColumnTotals && !config.options.showGrandTotal
            ? "columns"
            : "rows",
    subtotals: !config.options.showSubtotals
      ? "none"
      : config.options.subtotalScope === "rows"
        ? "rows"
        : config.options.subtotalScope === "columns"
          ? "columns"
          : "both"
  };
}

function totalsFromSelection(sel: LayoutOptionsSelection) {
  return {
    showGrandTotal: sel.grandTotals === "both" || sel.grandTotals === "rows",
    showColumnTotals: sel.grandTotals === "both" || sel.grandTotals === "columns",
    showSubtotals: sel.subtotals !== "none",
    subtotalScope: (sel.subtotals === "none" ? "both" : sel.subtotals) as "both" | "rows" | "columns"
  };
}

export function applyInventoryLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildInventoryFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    });
    return {
      ...flat,
      options: {
        ...flat.options,
        ...totals,
        compactMode: false,
        layoutForm: "flat",
        drillDown: false
      }
    };
  }
  const classic = buildInventoryClassicPivotConfig(from);
  return {
    ...classic,
    options: {
      ...classic.options,
      ...totals,
      layoutForm: sel.layoutForm,
      compactMode: sel.layoutForm === "compact",
      drillDown: classic.options.drillDown ?? true
    }
  };
}

export function buildInventoryClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(INVENTORY_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["client_name", "agent_name"].filter((id) => available.has(id));
  const fromLayout = from ? resolveLayoutForm(from.options) : null;
  const keepRows = fromLayout === "classic" || fromLayout === "compact";
  const baseRows =
    from && keepRows && from.rows.length
      ? from.rows.filter((id) => available.has(id))
      : preferRows;
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "amount", aggregation: "SUM" as const, label: "Сумма" }];

  return {
    rows: baseRows.length ? baseRows : preferRows,
    columns: from?.columns?.filter((id) => available.has(id)) ?? [],
    values,
    reportFilters: from?.reportFilters ?? [],
    filters: from?.filters ?? [],
    calculatedMeasures: from?.calculatedMeasures,
    options: {
      ...(from?.options ?? {}),
      layoutForm: "classic",
      compactMode: false,
      drillDown: from?.options?.drillDown ?? true,
      showGrandTotal: true,
      showSubtotals: true,
      showColumnTotals: true
    }
  };
}