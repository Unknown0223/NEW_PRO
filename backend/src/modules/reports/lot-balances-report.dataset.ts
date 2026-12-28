/**
 * Lot balances: warehouse × product × batch_no ledger from warehouse_transfer_lines.
 * `batch_no` exists only on transfer lines in SALEC — this is the lot stock model.
 * Product-level `stock.qty` is attached as stock_qty for cross-check (not lot-keyed).
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";

export const LOT_BALANCES_DATASET_CAP = 5000;

export const LOT_BALANCES_PIVOT_FIELDS = [
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" as const },
  { id: "category_name", label: "КАТЕГОРИЯ", dataType: "string" as const },
  { id: "sku", label: "КОД", dataType: "string" as const },
  { id: "product_name", label: "НАИМЕНОВАНИЕ", dataType: "string" as const },
  { id: "batch_no", label: "ПАРТИЯ", dataType: "string" as const },
  { id: "qty", label: "ОСТАТОК ПАРТИИ", dataType: "number" as const },
  { id: "stock_qty", label: "ОСТАТОК СКЛАДА", dataType: "number" as const }
];

export type LotMove = {
  warehouse_id: number;
  product_id: number;
  batch_no: string;
  qty: number;
};

export type LotBalanceDisplayRow = {
  warehouse_name: string;
  category_name: string;
  sku: string;
  product_name: string;
  batch_no: string;
  qty: number;
  stock_qty: number;
};

export type LotBalancesFilters = {
  warehouse_id?: number;
  category_id?: number;
  q: string;
  qty_mode: "all" | "positive" | "zero";
};

export function netLotMoves(moves: LotMove[]): LotMove[] {
  const map = new Map<string, LotMove>();
  for (const m of moves) {
    const batch = m.batch_no.trim();
    if (!batch) continue;
    const key = `${m.warehouse_id}|${m.product_id}|${batch}`;
    const cur = map.get(key);
    if (cur) cur.qty += m.qty;
    else map.set(key, { ...m, batch_no: batch, qty: m.qty });
  }
  return [...map.values()].filter((r) => Number.isFinite(r.qty));
}

/** Attach product-level stock qty (warehouse×product) onto netted lot rows. */
export function attachStockQty(
  lots: LotMove[],
  stockByWhProduct: Map<string, number>
): Array<LotMove & { stock_qty: number }> {
  return lots.map((l) => ({
    ...l,
    stock_qty: stockByWhProduct.get(`${l.warehouse_id}|${l.product_id}`) ?? 0
  }));
}

export function mapLotBalanceRow(r: LotBalanceDisplayRow): Record<string, unknown> {
  return {
    warehouse_name: r.warehouse_name ?? "",
    category_name: r.category_name ?? "",
    sku: r.sku ?? "",
    product_name: r.product_name ?? "",
    batch_no: r.batch_no ?? "",
    qty: Number(r.qty) || 0,
    stock_qty: Number(r.stock_qty) || 0
  };
}

function num(v: Prisma.Decimal | number | string | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export async function getLotBalancesReportDataset(
  tenantId: number,
  f: LotBalancesFilters,
  allowedWarehouseIds: number[] | null
) {
  const warehouseFilter =
    f.warehouse_id != null
      ? Prisma.sql`AND w.id = ${f.warehouse_id}`
      : allowedWarehouseIds && allowedWarehouseIds.length
        ? Prisma.sql`AND w.id IN (${Prisma.join(allowedWarehouseIds)})`
        : allowedWarehouseIds && allowedWarehouseIds.length === 0
          ? Prisma.sql`AND FALSE`
          : Prisma.empty;

  const categoryFilter =
    f.category_id != null ? Prisma.sql`AND p.category_id = ${f.category_id}` : Prisma.empty;

  const q = f.q.trim();
  const searchFilter = q
    ? Prisma.sql`AND (
        p.name ILIKE ${`%${q.replace(/%/g, "\\%").replace(/_/g, "\\_")}%`}
        OR COALESCE(p.sku, '') ILIKE ${`%${q.replace(/%/g, "\\%").replace(/_/g, "\\_")}%`}
        OR l.batch_no ILIKE ${`%${q.replace(/%/g, "\\%").replace(/_/g, "\\_")}%`}
      )`
    : Prisma.empty;

  type RawMove = {
    warehouse_id: number;
    product_id: number;
    batch_no: string;
    qty: Prisma.Decimal;
    warehouse_name: string;
    category_name: string | null;
    sku: string | null;
    product_name: string;
  };

  const inbound = await prisma.$queryRaw<RawMove[]>`
    SELECT
      t.destination_warehouse_id AS warehouse_id,
      l.product_id,
      TRIM(l.batch_no) AS batch_no,
      COALESCE(l.received_qty, l.qty) AS qty,
      w.name AS warehouse_name,
      c.name AS category_name,
      p.sku,
      p.name AS product_name
    FROM warehouse_transfer_lines l
    INNER JOIN warehouse_transfers t ON t.id = l.transfer_id
    INNER JOIN warehouses w ON w.id = t.destination_warehouse_id AND w.tenant_id = t.tenant_id
    INNER JOIN products p ON p.id = l.product_id AND p.tenant_id = t.tenant_id
    LEFT JOIN product_categories c ON c.id = p.category_id AND c.tenant_id = t.tenant_id
    WHERE t.tenant_id = ${tenantId}
      AND t.status = 'received'
      AND l.batch_no IS NOT NULL
      AND TRIM(l.batch_no) <> ''
      ${warehouseFilter}
      ${categoryFilter}
      ${searchFilter}
  `;

  /** Outbound: in transit uses planned qty; received uses actual received_qty. */
  const outbound = await prisma.$queryRaw<RawMove[]>`
    SELECT
      t.source_warehouse_id AS warehouse_id,
      l.product_id,
      TRIM(l.batch_no) AS batch_no,
      CASE
        WHEN t.status = 'received' THEN -COALESCE(l.received_qty, l.qty)
        ELSE -l.qty
      END AS qty,
      w.name AS warehouse_name,
      c.name AS category_name,
      p.sku,
      p.name AS product_name
    FROM warehouse_transfer_lines l
    INNER JOIN warehouse_transfers t ON t.id = l.transfer_id
    INNER JOIN warehouses w ON w.id = t.source_warehouse_id AND w.tenant_id = t.tenant_id
    INNER JOIN products p ON p.id = l.product_id AND p.tenant_id = t.tenant_id
    LEFT JOIN product_categories c ON c.id = p.category_id AND c.tenant_id = t.tenant_id
    WHERE t.tenant_id = ${tenantId}
      AND t.status IN ('in_transit', 'received', 'pending_confirm')
      AND t.started_at IS NOT NULL
      AND l.batch_no IS NOT NULL
      AND TRIM(l.batch_no) <> ''
      ${warehouseFilter}
      ${categoryFilter}
      ${searchFilter}
  `;

  const meta = new Map<
    string,
    {
      warehouse_name: string;
      category_name: string;
      sku: string;
      product_name: string;
    }
  >();
  const moves: LotMove[] = [];
  for (const r of [...inbound, ...outbound]) {
    const batch = String(r.batch_no ?? "").trim();
    if (!batch) continue;
    const key = `${r.warehouse_id}|${r.product_id}|${batch}`;
    if (!meta.has(key)) {
      meta.set(key, {
        warehouse_name: r.warehouse_name ?? "",
        category_name: r.category_name ?? "",
        sku: r.sku ?? "",
        product_name: r.product_name ?? ""
      });
    }
    moves.push({
      warehouse_id: Number(r.warehouse_id),
      product_id: Number(r.product_id),
      batch_no: batch,
      qty: num(r.qty)
    });
  }

  let netted = netLotMoves(moves);
  if (f.qty_mode === "positive") netted = netted.filter((r) => r.qty > 0);
  if (f.qty_mode === "zero") netted = netted.filter((r) => r.qty === 0);

  const stockRows = await prisma.$queryRaw<
    Array<{ warehouse_id: number; product_id: number; qty: Prisma.Decimal }>
  >`
    SELECT s.warehouse_id, s.product_id, s.qty
    FROM stock s
    INNER JOIN warehouses w ON w.id = s.warehouse_id AND w.tenant_id = s.tenant_id
    WHERE s.tenant_id = ${tenantId}
      ${warehouseFilter}
  `;
  const stockMap = new Map<string, number>();
  for (const s of stockRows) {
    stockMap.set(`${Number(s.warehouse_id)}|${Number(s.product_id)}`, num(s.qty));
  }
  const withStock = attachStockQty(netted, stockMap);

  withStock.sort((a, b) => {
    const ma = meta.get(`${a.warehouse_id}|${a.product_id}|${a.batch_no}`);
    const mb = meta.get(`${b.warehouse_id}|${b.product_id}|${b.batch_no}`);
    const na = `${ma?.warehouse_name ?? ""}\0${ma?.product_name ?? ""}\0${a.batch_no}`;
    const nb = `${mb?.warehouse_name ?? ""}\0${mb?.product_name ?? ""}\0${b.batch_no}`;
    return na.localeCompare(nb, "ru");
  });

  const truncated = withStock.length > LOT_BALANCES_DATASET_CAP;
  const sliced = truncated ? withStock.slice(0, LOT_BALANCES_DATASET_CAP) : withStock;
  const rows = sliced.map((r) => {
    const m = meta.get(`${r.warehouse_id}|${r.product_id}|${r.batch_no}`);
    return mapLotBalanceRow({
      warehouse_name: m?.warehouse_name ?? "",
      category_name: m?.category_name ?? "",
      sku: m?.sku ?? "",
      product_name: m?.product_name ?? "",
      batch_no: r.batch_no,
      qty: r.qty,
      stock_qty: r.stock_qty
    });
  });

  return {
    fields: LOT_BALANCES_PIVOT_FIELDS,
    rows,
    total: sliced.length,
    truncated
  };
}
