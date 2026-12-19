import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const STOCK_RECEIPTS_DEFAULT_FLAT_FIELD_IDS = [
  "category_name",
  "sku",
  "product_name",
  "last_purchase_at",
  "qty",
  "price",
  "total"
] as const;

export const STOCK_RECEIPTS_PIVOT_FIELDS: PivotField[] = [
  { id: "product_id", label: "ИД ТОВАРА", dataType: "number" },
  { id: "category_name", label: "КАТЕГОРИЯ", dataType: "string" },
  { id: "sku", label: "КОД", dataType: "string" },
  { id: "product_name", label: "НАИМЕНОВАНИЕ", dataType: "string" },
  { id: "last_purchase_at", label: "ПОСЛЕДНИЙ ЗАКУП", dataType: "date" },
  { id: "qty", label: "КОЛ-ВО", dataType: "number" },
  { id: "price", label: "ЦЕНА", dataType: "number" },
  { id: "total", label: "СУММА", dataType: "number" }
];

export function buildStockReceiptsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(STOCK_RECEIPTS_PIVOT_FIELDS.map((f) => f.id));
  const rows = STOCK_RECEIPTS_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyStockReceiptsLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildStockReceiptsFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    });
    return {
      ...flat,
      options: { ...flat.options, ...totals, compactMode: false, layoutForm: "flat", drillDown: false }
    };
  }
  return buildStockReceiptsFlatPivotConfig(from);
}

export function buildStockReceiptsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  return buildStockReceiptsFlatPivotConfig(from);
}