import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const LOT_BALANCES_DEFAULT_FLAT_FIELD_IDS = [
  "warehouse_name",
  "category_name",
  "sku",
  "product_name",
  "batch_no",
  "qty",
  "stock_qty"
] as const;

export const LOT_BALANCES_PIVOT_FIELDS: PivotField[] = [
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" },
  { id: "category_name", label: "КАТЕГОРИЯ", dataType: "string" },
  { id: "sku", label: "КОД", dataType: "string" },
  { id: "product_name", label: "НАИМЕНОВАНИЕ", dataType: "string" },
  { id: "batch_no", label: "ПАРТИЯ", dataType: "string" },
  { id: "qty", label: "ОСТАТОК ПАРТИИ", dataType: "number" },
  { id: "stock_qty", label: "ОСТАТОК СКЛАДА", dataType: "number" }
];

export function buildLotBalancesFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(LOT_BALANCES_PIVOT_FIELDS.map((f) => f.id));
  const rows = LOT_BALANCES_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyLotBalancesLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildLotBalancesFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    });
    return {
      ...flat,
      options: { ...flat.options, ...totals, compactMode: false, layoutForm: "flat", drillDown: false }
    };
  }
  const classic = buildLotBalancesClassicPivotConfig(from);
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

export function buildLotBalancesClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(LOT_BALANCES_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["warehouse_name", "product_name", "batch_no"].filter((id) => available.has(id));
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "qty", aggregation: "SUM" as const, label: "Остаток" }];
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
