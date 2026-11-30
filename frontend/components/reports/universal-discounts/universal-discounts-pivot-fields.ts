import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const UNIVERSAL_DISCOUNTS_DEFAULT_FLAT_FIELD_IDS = [
  "order_id",
  "order_date",
  "order_number",
  "client_name",
  "agent_name",
  "discount_sum",
  "total_sum",
  "status"
] as const;

export const UNIVERSAL_DISCOUNTS_PIVOT_FIELDS: PivotField[] = [
  { id: "order_id", label: "ID ЗАКАЗА", dataType: "number" },
  { id: "order_date", label: "ДАТА", dataType: "date" },
  { id: "order_number", label: "№ ЗАКАЗА", dataType: "string" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "discount_sum", label: "СКИДКА", dataType: "number" },
  { id: "total_sum", label: "СУММА", dataType: "number" },
  { id: "status", label: "СТАТУС", dataType: "string" }
];

export function buildUniversalDiscountsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(UNIVERSAL_DISCOUNTS_PIVOT_FIELDS.map((f) => f.id));
  const rows = UNIVERSAL_DISCOUNTS_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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
    subtotalScope: (sel.subtotals === "none" ? "both" : sel.subtotals) as
      | "both"
      | "rows"
      | "columns"
  };
}

export function applyUniversalDiscountsLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildUniversalDiscountsFlatPivotConfig({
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
  const classic = buildUniversalDiscountsClassicPivotConfig(from);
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

/** Classic needs ≥1 value — default SUM(discount_sum). */
export function buildUniversalDiscountsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(UNIVERSAL_DISCOUNTS_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["agent_name", "client_name", "status"].filter((id) => available.has(id));
  const fromLayout = from ? resolveLayoutForm(from.options) : null;
  const keepRows = fromLayout === "classic" || fromLayout === "compact";
  const baseRows =
    from && keepRows && from.rows.length
      ? from.rows.filter((id) => available.has(id))
      : preferRows;
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "discount_sum", aggregation: "SUM" as const, label: "Скидка" }];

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