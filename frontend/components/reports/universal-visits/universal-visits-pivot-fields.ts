import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const UNIVERSAL_VISITS_DEFAULT_FLAT_FIELD_IDS = [
  "agent_id",
  "agent_name",
  "okb",
  "akb",
  "orders_count",
  "sales_sum",
  "refusals",
  "photo_reports",
  "visited",
  "not_visited",
  "planned",
  "visit_pct"
] as const;

export const UNIVERSAL_VISITS_PIVOT_FIELDS: PivotField[] = [
  { id: "agent_id", label: "ИД АГЕНТА", dataType: "number" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "okb", label: "ОКБ", dataType: "number" },
  { id: "akb", label: "АКБ", dataType: "number" },
  { id: "orders_count", label: "КОЛ-ВО ЗАКАЗ.", dataType: "number" },
  { id: "sales_sum", label: "СУММА", dataType: "number" },
  { id: "refusals", label: "ОТКАЗЫ", dataType: "number" },
  { id: "photo_reports", label: "ФОТООТЧЁТЫ", dataType: "number" },
  { id: "visited", label: "ПОСЕЩЁННЫЕ", dataType: "number" },
  { id: "not_visited", label: "НЕПОСЕЩЕННЫЕ", dataType: "number" },
  { id: "planned", label: "ПЛАН", dataType: "number" },
  { id: "visit_pct", label: "% ПОСЕЩ.", dataType: "number" }
];

export function buildUniversalVisitsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(UNIVERSAL_VISITS_PIVOT_FIELDS.map((f) => f.id));
  const rows = UNIVERSAL_VISITS_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyUniversalVisitsLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildUniversalVisitsFlatPivotConfig({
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
  const classic = buildUniversalVisitsClassicPivotConfig(from);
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
export function buildUniversalVisitsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(UNIVERSAL_VISITS_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["agent_name"].filter((id) => available.has(id));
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