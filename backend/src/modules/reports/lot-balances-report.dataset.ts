/**
 * Ruling: warehouse × product × batch_no from transfer lines (SalesDoc `/pivot/lotReport`).
 * Best-effort: SALEC stock is not lot-keyed; qty is net of received/in-transit transfer moves.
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
  { id: "qty", label: "ОСТАТОК", dataType: "number" as const }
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

export function mapLotBalanceRow(r: LotBalanceDisplayRow): Record<string, unknown> {
  return {
    warehouse_name: r.warehouse_name ?? "",
    category_name: r.category_name ?? "",
    sku: r.sku ?? "",
    product_name: r.product_name ?? "",
    batch_no: r.batch_no ?? "",
    qty: Number(r.qty) || 0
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

  const outbound = await prisma.$queryRaw<RawMove[]>`
    SELECT
      t.source_warehouse_id AS warehouse_id,
      l.product_id,
      TRIM(l.batch_no) AS batch_no,
      -l.qty AS qty,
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

  netted.sort((a, b) => {
    const ma = meta.get(`${a.warehouse_id}|${a.product_id}|${a.batch_no}`);
    const mb = meta.get(`${b.warehouse_id}|${b.product_id}|${b.batch_no}`);
    const na = `${ma?.warehouse_name ?? ""}\0${ma?.product_name ?? ""}\0${a.batch_no}`;
    const nb = `${mb?.warehouse_name ?? ""}\0${mb?.product_name ?? ""}\0${b.batch_no}`;
    return na.localeCompare(nb, "ru");
  });

  const truncated = netted.length > LOT_BALANCES_DATASET_CAP;
  const sliced = truncated ? netted.slice(0, LOT_BALANCES_DATASET_CAP) : netted;
  const rows = sliced.map((r) => {
    const m = meta.get(`${r.warehouse_id}|${r.product_id}|${r.batch_no}`);
    return mapLotBalanceRow({
      warehouse_name: m?.warehouse_name ?? "",
      category_name: m?.category_name ?? "",
      sku: m?.sku ?? "",
      product_name: m?.product_name ?? "",
      batch_no: r.batch_no,
      qty: r.qty
    });
  });

  return {
    fields: LOT_BALANCES_PIVOT_FIELDS,
    rows,
    total: sliced.length,
    truncated
  };
}
