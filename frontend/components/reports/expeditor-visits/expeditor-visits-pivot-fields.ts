import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const EXPEDITOR_VISITS_DEFAULT_FLAT_FIELD_IDS = [
  "expeditor_id",
  "expeditor_name",
  "planned",
  "visited",
  "no_visited",
  "order_count",
  "defect_count",
  "payment_sum"
] as const;

export const EXPEDITOR_VISITS_PIVOT_FIELDS: PivotField[] = [
  { id: "expeditor_id", label: "ИД ЭКСПЕДИТОРА", dataType: "number" },
  { id: "expeditor_name", label: "ДОСТАВЩИК", dataType: "string" },
  { id: "planned", label: "ПЛАНОВЫЙ ВИЗИТ", dataType: "number" },
  { id: "visited", label: "ПОСЕЩЕНО", dataType: "number" },
  { id: "no_visited", label: "НЕ ПОСЕЩЕНО", dataType: "number" },
  { id: "order_count", label: "ДОСТАВКА ФАКТОВ", dataType: "number" },
  { id: "defect_count", label: "ПОЛНЫЙ ВОЗВРАТ", dataType: "number" },
  { id: "payment_sum", label: "ОПЛАТА", dataType: "number" }
];

export function buildExpeditorVisitsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(EXPEDITOR_VISITS_PIVOT_FIELDS.map((f) => f.id));
  const rows = EXPEDITOR_VISITS_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyExpeditorVisitsLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildExpeditorVisitsFlatPivotConfig({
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
  const classic = buildExpeditorVisitsClassicPivotConfig(from);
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

export function buildExpeditorVisitsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(EXPEDITOR_VISITS_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["expeditor_name"].filter((id) => available.has(id));
  const fromLayout = from ? resolveLayoutForm(from.options) : null;
  const keepRows = fromLayout === "classic" || fromLayout === "compact";
  const baseRows =
    from && keepRows && from.rows.length
      ? from.rows.filter((id) => available.has(id))
      : preferRows;
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values
      : [{ fieldId: "payment_sum", aggregation: "SUM" as const, label: "Оплата" }];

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