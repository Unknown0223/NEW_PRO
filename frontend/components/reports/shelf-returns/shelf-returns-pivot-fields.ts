import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import { resolveLayoutForm } from "@/lib/pivot-layout-form";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const SHELF_RETURNS_DEFAULT_FLAT_FIELD_IDS = [
  "client_name",
  "client_id",
  "client_code",
  "client_legal_name",
  "client_category",
  "territory",
  "qty",
  "expeditor_name",
  "order_id",
  "order_number",
  "payment_method",
  "price_type",
  "warehouse_name",
  "order_date",
  "shipped_at",
  "status_label",
  "trade_direction",
  "volume",
  "amount",
  "agent_name",
  "agent_code",
  "supervisor_name",
  "supervisor_code",
  "product_id",
  "product_sku",
  "product_name",
  "product_group",
  "product_category",
  "pack_qty",
  "product_volume",
  "return_reason"
] as const;

export const SHELF_RETURNS_PIVOT_FIELDS: PivotField[] = [
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "client_id", label: "ИД КЛИЕНТА", dataType: "number" },
  { id: "client_code", label: "КОД КЛИЕНТА", dataType: "string" },
  { id: "client_legal_name", label: "ЮР. НАЗ. КЛИЕНТА", dataType: "string" },
  { id: "client_category", label: "КАТ-Я КЛИЕНТА", dataType: "string" },
  { id: "territory", label: "ТЕРРИТОРИЯ", dataType: "string" },
  { id: "qty", label: "КОЛИЧЕСТВО", dataType: "number" },
  { id: "expeditor_name", label: "ЭКСПЕДИТОР", dataType: "string" },
  { id: "order_id", label: "ИД ЗАКАЗА", dataType: "number" },
  { id: "order_number", label: "НОМЕР ЗАКАЗА", dataType: "string" },
  { id: "payment_method", label: "СПОСОБ ОПЛАТЫ", dataType: "string" },
  { id: "price_type", label: "ТИП ЦЕНЫ", dataType: "string" },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" },
  { id: "order_date", label: "ДАТА ЗАЯВКИ", dataType: "date" },
  { id: "shipped_at", label: "ДАТА ОТГРУЗКИ", dataType: "date" },
  { id: "status_label", label: "СТАТУС", dataType: "string" },
  { id: "trade_direction", label: "НАПРАВЛЕНИЕ ТОРГОВЛИ", dataType: "string" },
  { id: "volume", label: "ОБЪЁМ", dataType: "number" },
  { id: "amount", label: "СУММА", dataType: "number" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "agent_code", label: "КОД АГЕНТА", dataType: "string" },
  { id: "supervisor_name", label: "СУПЕРВАЙЗЕР", dataType: "string" },
  { id: "supervisor_code", label: "КОД СУПЕРВАЙЗЕРА", dataType: "string" },
  { id: "product_id", label: "ИД ТОВАРА", dataType: "number" },
  { id: "product_sku", label: "КОД ТОВАРА", dataType: "string" },
  { id: "product_name", label: "ТОВАР", dataType: "string" },
  { id: "product_group", label: "ГРУППА ТОВАРА", dataType: "string" },
  { id: "product_category", label: "КАТ-Я ТОВАРА", dataType: "string" },
  { id: "pack_qty", label: "КОЛ-ВО В УПАКОВКЕ", dataType: "number" },
  { id: "product_volume", label: "ОБЪЁМ ТОВАРА", dataType: "number" },
  { id: "return_reason", label: "ПРИЧИНА ВОЗВРАТА", dataType: "string" }
];

export function buildShelfReturnsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(SHELF_RETURNS_PIVOT_FIELDS.map((f) => f.id));
  const rows = SHELF_RETURNS_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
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

export function applyShelfReturnsLayoutOptions(
  from: PivotConfig | undefined,
  sel: LayoutOptionsSelection
): PivotConfig {
  const totals = totalsFromSelection(sel);
  if (sel.layoutForm === "flat") {
    const flat = buildShelfReturnsFlatPivotConfig({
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
  const classic = buildShelfReturnsClassicPivotConfig(from);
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

/** Classic needs ≥1 value — default SUM(amount). */
export function buildShelfReturnsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  const available = new Set(SHELF_RETURNS_PIVOT_FIELDS.map((f) => f.id));
  const preferRows = ["agent_name", "client_name", "product_name", "status_label"].filter((id) =>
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