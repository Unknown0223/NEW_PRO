import { z } from "zod";
import { stockBalancesQuerySchema } from "../../contracts/stock.schemas";
import type { StockBalancesPivotFilters } from "./stock-balances-report.dataset";

const stockBalancesPivotQuerySchema = stockBalancesQuerySchema
  .omit({ page: true, limit: true, view: true })
  .extend({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(5000).optional().default(5000)
  });

export function parseStockBalancesPivotQuery(raw: Record<string, string | undefined>): StockBalancesPivotFilters | null {
  const parsed = stockBalancesPivotQuerySchema.safeParse({ ...raw, view: "by_warehouse" });
  if (!parsed.success) return null;
  const q = parsed.data;
  return {
    purpose: q.purpose,
    warehouse_id: q.warehouse_id,
    category_id: q.category_id,
    group_id: q.group_id,
    active_only: q.active_only === "true",
    qty_mode: q.qty_mode,
    q: q.q ?? "",
    sort: q.sort,
    page: q.page,
    limit: q.limit
  };
}