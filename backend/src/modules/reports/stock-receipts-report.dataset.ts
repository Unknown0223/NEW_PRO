/**
 * Ruling: product-aggregated receipt lines in period (SalesDoc `/pivot/purchase`, best-effort).
 */
import { listStockReceiptReport } from "../stock/stock.receipt-report.list";
import type { StockReceiptReportOpts } from "../stock/stock.receipt-report.types";

export const STOCK_RECEIPTS_DATASET_CAP = 5000;

export const STOCK_RECEIPTS_PIVOT_FIELDS = [
  { id: "product_id", label: "ИД ТОВАРА", dataType: "number" as const },
  { id: "category_name", label: "КАТЕГОРИЯ", dataType: "string" as const },
  { id: "sku", label: "КОД", dataType: "string" as const },
  { id: "product_name", label: "НАИМЕНОВАНИЕ", dataType: "string" as const },
  { id: "last_purchase_at", label: "ПОСЛЕДНИЙ ЗАКУП", dataType: "date" as const },
  { id: "qty", label: "КОЛ-ВО", dataType: "number" as const },
  { id: "price", label: "ЦЕНА", dataType: "number" as const },
  { id: "total", label: "СУММА", dataType: "number" as const }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export async function getStockReceiptsReportDataset(tenantId: number, opts: StockReceiptReportOpts) {
  const capped: StockReceiptReportOpts = { ...opts, page: 1, limit: STOCK_RECEIPTS_DATASET_CAP };
  const result = await listStockReceiptReport(tenantId, capped);
  const truncated = result.total > result.data.length;
  const rows = result.data.map((r) => ({
    product_id: r.product_id,
    category_name: r.category_name ?? "",
    sku: r.sku,
    product_name: r.product_name,
    last_purchase_at: r.last_purchase_at,
    qty: num(r.qty),
    price: num(r.price),
    total: num(r.total)
  }));
  return { fields: STOCK_RECEIPTS_PIVOT_FIELDS, rows, total: result.total, truncated };
}