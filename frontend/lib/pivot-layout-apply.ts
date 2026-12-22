import type { PivotConfig, PivotValue } from "@salec/pivot-engine";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";

export type PivotLayoutSelection = {
  layoutForm: "flat" | "classic" | "compact";
  grandTotals: "none" | "both" | "rows" | "columns";
  subtotals: "none" | "both" | "rows" | "columns";
};

export function totalsFromLayoutSelection(sel: PivotLayoutSelection) {
  return {
    showGrandTotal: sel.grandTotals === "both" || sel.grandTotals === "rows",
    showColumnTotals: sel.grandTotals === "both" || sel.grandTotals === "columns",
    showSubtotals: sel.subtotals !== "none",
    subtotalScope: (sel.subtotals === "none" ? "both" : sel.subtotals) as "both" | "rows" | "columns"
  };
}

/** Опции диалогидаги radiolar joriy hisobotdan o‘qiladi. */
export function layoutSelectionFromConfig(config: PivotConfig): PivotLayoutSelection {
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

/** Klassik / ixcham: satrlar + bitta yig‘indi. Flat qatorlar klassikka ko‘chmaydi. */
export function buildClassicPivotConfig(
  from: PivotConfig | undefined,
  available: Set<string>,
  preferRowIds: string[],
  defaultValue: PivotValue
): PivotConfig {
  const preferRows = preferRowIds.filter((id) => available.has(id));
  const fromLayout = from ? resolveLayoutForm(from.options) : null;
  const keepRows = fromLayout === "classic" || fromLayout === "compact";
  const baseRows =
    from && keepRows && from.rows.length
      ? from.rows.filter((id) => available.has(id))
      : preferRows;
  const values =
    from?.values?.length && from.values.some((v) => available.has(v.fieldId))
      ? from.values.filter((v) => available.has(v.fieldId))
      : available.has(defaultValue.fieldId)
        ? [defaultValue]
        : [];
  return {
    rows: baseRows.length ? baseRows : preferRows,
    columns: from?.columns?.filter((id) => available.has(id)) ?? [],
    values,
    reportFilters: from?.reportFilters?.filter((id) => available.has(id)) ?? [],
    filters: from?.filters ?? [],
    calculatedMeasures: from?.calculatedMeasures,
    options: {
      ...(from?.options ?? {}),
      layoutForm: "classic",
      compactMode: false,
      drillDown: true,
      showGrandTotal: true,
      showSubtotals: true,
      showColumnTotals: true
    }
  };
}

/**
 * Jadvalda qolinsa ustun tartibi saqlanadi.
 * Klassik yoki ixchamga o‘tsa yig‘indi ochiladi.
 */
export function applyPivotLayoutSelection(
  from: PivotConfig | undefined,
  sel: PivotLayoutSelection,
  flat: PivotConfig,
  classic: PivotConfig
): PivotConfig {
  const totals = totalsFromLayoutSelection(sel);
  const stayingFlat =
    sel.layoutForm === "flat" && from != null && resolveLayoutForm(from.options) === "flat";
  const base = sel.layoutForm === "flat" ? (stayingFlat ? from : flat) : classic;
  return {
    ...base,
    options: {
      ...base.options,
      ...totals,
      layoutForm: sel.layoutForm,
      compactMode: sel.layoutForm === "compact",
      drillDown: sel.layoutForm !== "flat"
    }
  };
}
