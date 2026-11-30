import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const RFM_DEFAULT_FLAT_FIELD_IDS = [
  "client_id",
  "client_name",
  "agent_name",
  "client_category",
  "last_order_at",
  "last_order_days",
  "order_count",
  "sales_sum",
  "avg_check",
  "r_score",
  "f_score",
  "m_score",
  "rfm_label"
] as const;

export const RFM_PIVOT_FIELDS: PivotField[] = [
  { id: "client_id", label: "ИД КЛИЕНТА", dataType: "number" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "client_category", label: "КАТЕГОРИЯ", dataType: "string" },
  { id: "last_order_at", label: "ПОСЛ. ЗАКАЗ", dataType: "date" },
  { id: "last_order_days", label: "ДНЕЙ", dataType: "number" },
  { id: "order_count", label: "ЗАКАЗОВ", dataType: "number" },
  { id: "sales_sum", label: "СУММА", dataType: "number" },
  { id: "avg_check", label: "СР. ЧЕК", dataType: "number" },
  { id: "r_score", label: "R", dataType: "number" },
  { id: "f_score", label: "F", dataType: "number" },
  { id: "m_score", label: "M", dataType: "number" },
  { id: "rfm_label", label: "RFM", dataType: "string" }
];

export function buildRfmFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(RFM_PIVOT_FIELDS.map((f) => f.id));
  const rows = RFM_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyRfmLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildRfmFlatPivotConfig({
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
  const classic = buildRfmClassicPivotConfig(from);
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

/** Classic needs ≥1 value — default SUM(sales_sum). */
export function buildRfmClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(RFM_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["agent_name", "client_category", "rfm_label"].filter((id) =>
    available.has(id)
  );
  const fromLayout = from ? resolveLayoutForm(from.options) : null;
  const keepRows = fromLayout === "classic" || fromLayout === "compact";
  const baseRows =
    from && keepRows && from.rows.length
      ? from.rows.filter((id) => available.has(id))
      : preferRows;
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "sales_sum", aggregation: "SUM" as const, label: "Сумма" }];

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