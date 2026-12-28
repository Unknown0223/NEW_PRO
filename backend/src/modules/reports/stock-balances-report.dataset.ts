/**
 * Ruling: grain = warehouse × product row (SalesDoc `/stock/stockReport/pivotDetail`, best-effort).
 */
import { listStockBalances } from "../stock/stock.service";
import type { WarehouseStockPurpose } from "../stock/stock.types";

export const STOCK_BALANCES_DATASET_CAP = 5000;

export type StockBalancesPivotFilters = {
  purpose: WarehouseStockPurpose;
  warehouse_id?: number;
  category_id?: number;
  group_id?: number;
  active_only: boolean;
  qty_mode: "all" | "positive" | "zero";
  q: string;
  sort: "name_asc" | "name_desc" | "available_desc";
  page: number;
  limit: number;
};

export const STOCK_BALANCES_PIVOT_FIELDS = [
  { id: "warehouse_id", label: "ИД СКЛАДА", dataType: "number" as const },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" as const },
  { id: "category_name", label: "КАТЕГОРИЯ", dataType: "string" as const },
  { id: "product_id", label: "ИД ТОВАРА", dataType: "number" as const },
  { id: "sku", label: "КОД", dataType: "string" as const },
  { id: "name", label: "НАИМЕНОВАНИЕ", dataType: "string" as const },
  { id: "qty", label: "ФАКТИЧЕСКИЙ ОСТАТОК", dataType: "number" as const },
  { id: "reserved_qty", label: "НОВЫЕ ЗАЯВКИ", dataType: "number" as const },
  { id: "available_qty", label: "ДОСТУПНО", dataType: "number" as const }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export async function getStockBalancesReportDataset(
  tenantId: number,
  f: StockBalancesPivotFilters,
  allowedWarehouseIds: number[] | null
) {
  const capped = { ...f, page: 1, limit: STOCK_BALANCES_DATASET_CAP };
  const result = await listStockBalances(tenantId, {
    view: "by_warehouse",
    purpose: capped.purpose,
    warehouse_id: capped.warehouse_id,
    category_id: capped.category_id,
    group_id: capped.group_id,
    active_only: capped.active_only,
    qty_mode: capped.qty_mode,
    q: capped.q,
    sort: capped.sort,
    page: capped.page,
    limit: capped.limit,
    price_type: null,
    allowed_warehouse_ids: allowedWarehouseIds
  });
  if (result.view !== "by_warehouse") {
    return { fields: STOCK_BALANCES_PIVOT_FIELDS, rows: [], total: 0, truncated: false };
  }
  const truncated = result.total > result.data.length;
  const rows = result.data.map((r) => ({
    warehouse_id: r.warehouse_id,
    warehouse_name: r.warehouse_name,
    category_name: r.category_name ?? "",
    product_id: r.product_id,
    sku: r.sku,
    name: r.name,
    qty: num(r.qty),
    reserved_qty: num(r.reserved_qty),
    available_qty: num(r.available_qty)
  }));
  return { fields: STOCK_BALANCES_PIVOT_FIELDS, rows, total: result.total, truncated };
}