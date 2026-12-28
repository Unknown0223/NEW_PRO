import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const STOCK_BALANCES_DEFAULT_FLAT_FIELD_IDS = [
  "warehouse_name",
  "category_name",
  "sku",
  "name",
  "qty",
  "reserved_qty",
  "available_qty"
] as const;

export const STOCK_BALANCES_PIVOT_FIELDS: PivotField[] = [
  { id: "warehouse_id", label: "ИД СКЛАДА", dataType: "number" },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" },
  { id: "category_name", label: "КАТЕГОРИЯ", dataType: "string" },
  { id: "product_id", label: "ИД ТОВАРА", dataType: "number" },
  { id: "sku", label: "КОД", dataType: "string" },
  { id: "name", label: "НАИМЕНОВАНИЕ", dataType: "string" },
  { id: "qty", label: "ФАКТИЧЕСКИЙ ОСТАТОК", dataType: "number" },
  { id: "reserved_qty", label: "НОВЫЕ ЗАЯВКИ", dataType: "number" },
  { id: "available_qty", label: "ДОСТУПНО", dataType: "number" }
];

export function buildStockBalancesFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(STOCK_BALANCES_PIVOT_FIELDS.map((f) => f.id));
  const rows = STOCK_BALANCES_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyStockBalancesLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildStockBalancesFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    });
    return {
      ...flat,
      options: { ...flat.options, ...totals, compactMode: false, layoutForm: "flat", drillDown: false }
    };
  }
  const classic = buildStockBalancesClassicPivotConfig(from);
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

export function buildStockBalancesClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(STOCK_BALANCES_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["warehouse_name", "name"].filter((id) => available.has(id));
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "available_qty", aggregation: "SUM" as const, label: "Доступно" }];
  return {
    rows: preferRows,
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