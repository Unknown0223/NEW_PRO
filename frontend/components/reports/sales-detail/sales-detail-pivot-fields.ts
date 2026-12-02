import type { PivotConfig } from "@salec/pivot-engine";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";
import {
  buildUniversalSalesFlatPivotConfig,
  selectionFromConfig,
  UNIVERSAL_SALES_DEFAULT_FLAT_FIELD_IDS,
  UNIVERSAL_SALES_PIVOT_FIELDS
} from "../universal-sales/universal-sales-pivot-fields";

export {
  UNIVERSAL_SALES_PIVOT_FIELDS as SALES_DETAIL_PIVOT_FIELDS,
  UNIVERSAL_SALES_DEFAULT_FLAT_FIELD_IDS as SALES_DETAIL_DEFAULT_FLAT_FIELD_IDS,
  selectionFromConfig
};

/** Wave 2 default: classic pivot, SUM(line_total). */
export function buildSalesDetailDefaultPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const classic = buildSalesDetailClassicPivotConfig(base);
  return classic;
}

export function buildSalesDetailClassicPivotConfig(from?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(UNIVERSAL_SALES_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["agent_name", "product_name", "client_name"].filter((id) => available.has(id));
  const fromLayout = from ? resolveLayoutForm(from.options) : null;
  const keepRows = fromLayout === "classic" || fromLayout === "compact";
  const baseRows =
    from && keepRows && from.rows?.length
      ? from.rows.filter((id) => available.has(id))
      : preferRows;
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "line_total", aggregation: "SUM" as const, label: "Сумма" }];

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

export function buildSalesDetailFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  return buildUniversalSalesFlatPivotConfig(base);
}

function totalsFromSelection(sel: LayoutOptionsSelection) {
  return {
    showGrandTotal: sel.grandTotals === "both" || sel.grandTotals === "rows",
    showColumnTotals: sel.grandTotals === "both" || sel.grandTotals === "columns",
    showSubtotals: sel.subtotals !== "none",
    subtotalScope: (sel.subtotals === "none" ? "both" : sel.subtotals) as "both" | "rows" | "columns"
  };
}

export function applySalesDetailLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildSalesDetailFlatPivotConfig({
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
  const classic = buildSalesDetailClassicPivotConfig(from);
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