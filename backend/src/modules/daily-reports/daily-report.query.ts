import { prisma } from "../../config/database";
import { branchLabelLookup, branchVisibleName } from "../tenant-settings/branch-display.pure";
import { loadActiveBranchNames, loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";
import {
  isCashPaymentType,
  tashkentDayRange,
  type MoneyAmount,
  type PieceLine
} from "./daily-report.pure";

type RawMoney = { branch: string | null; amount: unknown };
type RawPay = { branch: string | null; payment_type: string | null; amount: unknown };
type RawPiece = {
  branch: string | null;
  category: string | null;
  consignment: boolean | null;
  qty: unknown;
  sort_order: number | null;
};

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fold(
  rows: Array<{ branch: string | null; amount: unknown }>,
  lookup: Map<string, string>
): MoneyAmount[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    const name = branchVisibleName(row.branch, lookup);
    const amount = num(row.amount);
    if (!name || amount === 0) continue;
    map.set(name, (map.get(name) ?? 0) + amount);
  }
  return [...map.entries()].map(([branch, amount]) => ({ branch, amount }));
}

export async function loadDailyReportFacts(tenantId: number, isoDate: string) {
  const { from, to } = tashkentDayRange(isoDate);
  const [sources, branchOrder, payments, debt, sales, refunds, sold, returned] = await Promise.all([
    loadBranchLabelSources(tenantId),
    loadActiveBranchNames(tenantId),
    prisma.$queryRaw<RawPay[]>`
      SELECT
        COALESCE(
          NULLIF(BTRIM(ws.branch_code), ''),
          NULLIF(BTRIM(ag.branch), ''),
          NULLIF(BTRIM(cag.branch), ''),
          NULLIF(BTRIM(cd.name), ''),
          ''
        ) AS branch,
        p.payment_type,
        SUM(p.amount) AS amount
      FROM client_payments p
      LEFT JOIN orders o ON o.id = p.order_id AND o.tenant_id = p.tenant_id
      LEFT JOIN work_slots ws ON ws.id = o.work_slot_id
      LEFT JOIN users ag ON ag.id = o.agent_id
      LEFT JOIN clients c ON c.id = p.client_id AND c.tenant_id = p.tenant_id
      LEFT JOIN users cag ON cag.id = c.agent_id
      LEFT JOIN cash_desks cd ON cd.id = p.cash_desk_id
      WHERE p.tenant_id = ${tenantId}
        AND p.deleted_at IS NULL
        AND p.workflow_status = 'confirmed'
        AND p.entry_kind = 'payment'
        AND COALESCE(p.paid_at, p.received_at, p.created_at) >= ${from}
        AND COALESCE(p.paid_at, p.received_at, p.created_at) < ${to}
      GROUP BY 1, 2
    `,
    prisma.$queryRaw<RawMoney[]>`
      SELECT
        COALESCE(NULLIF(BTRIM(u.branch), ''), '') AS branch,
        SUM(CASE WHEN b.balance < 0 THEN -b.balance ELSE 0 END) AS amount
      FROM client_balances b
      JOIN clients c ON c.id = b.client_id AND c.tenant_id = b.tenant_id
      LEFT JOIN users u ON u.id = c.agent_id
      WHERE b.tenant_id = ${tenantId}
      GROUP BY 1
    `,
    prisma.$queryRaw<RawMoney[]>`
      SELECT
        COALESCE(NULLIF(BTRIM(ws.branch_code), ''), NULLIF(BTRIM(ag.branch), ''), '') AS branch,
        SUM(o.total_sum) AS amount
      FROM orders o
      LEFT JOIN work_slots ws ON ws.id = o.work_slot_id
      LEFT JOIN users ag ON ag.id = o.agent_id
      WHERE o.tenant_id = ${tenantId}
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        AND EXISTS (
          SELECT 1 FROM order_status_logs l
          WHERE l.order_id = o.id
            AND l.to_status = 'delivered'
            AND l.superseded_at IS NULL
            AND l.created_at >= ${from}
            AND l.created_at < ${to}
        )
      GROUP BY 1
    `,
    prisma.$queryRaw<RawMoney[]>`
      SELECT
        COALESCE(NULLIF(BTRIM(ws.branch_code), ''), NULLIF(BTRIM(ag.branch), ''), '') AS branch,
        SUM(COALESCE(sr.refund_amount, 0)) AS amount
      FROM sales_returns sr
      JOIN orders o ON o.id = sr.order_id AND o.tenant_id = sr.tenant_id
      LEFT JOIN work_slots ws ON ws.id = o.work_slot_id
      LEFT JOIN users ag ON ag.id = o.agent_id
      WHERE sr.tenant_id = ${tenantId}
        AND sr.status = 'posted'
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        AND EXISTS (
          SELECT 1 FROM order_status_logs l
          WHERE l.order_id = o.id
            AND l.to_status = 'delivered'
            AND l.superseded_at IS NULL
            AND l.created_at >= ${from}
            AND l.created_at < ${to}
        )
      GROUP BY 1
    `,
    prisma.$queryRaw<RawPiece[]>`
      SELECT
        COALESCE(NULLIF(BTRIM(ws.branch_code), ''), NULLIF(BTRIM(ag.branch), ''), '') AS branch,
        COALESCE(NULLIF(BTRIM(cat.name), ''), NULLIF(BTRIM(pr.name), '')) AS category,
        o.is_consignment AS consignment,
        SUM(oi.qty) AS qty,
        MIN(cat.sort_order) AS sort_order
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN products pr ON pr.id = oi.product_id
      LEFT JOIN product_categories cat ON cat.id = pr.category_id
      LEFT JOIN work_slots ws ON ws.id = o.work_slot_id
      LEFT JOIN users ag ON ag.id = o.agent_id
      WHERE o.tenant_id = ${tenantId}
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        AND oi.is_bonus = false
        AND (oi.exchange_line_kind IS NULL OR oi.exchange_line_kind = 'plus')
        AND EXISTS (
          SELECT 1 FROM order_status_logs l
          WHERE l.order_id = o.id
            AND l.to_status = 'delivered'
            AND l.superseded_at IS NULL
            AND l.created_at >= ${from}
            AND l.created_at < ${to}
        )
      GROUP BY 1, 2, 3
    `,
    prisma.$queryRaw<RawPiece[]>`
      SELECT
        COALESCE(NULLIF(BTRIM(ws.branch_code), ''), NULLIF(BTRIM(ag.branch), ''), '') AS branch,
        COALESCE(NULLIF(BTRIM(cat.name), ''), NULLIF(BTRIM(pr.name), '')) AS category,
        o.is_consignment AS consignment,
        SUM(srl.qty) AS qty,
        MIN(cat.sort_order) AS sort_order
      FROM sales_return_lines srl
      JOIN sales_returns sr ON sr.id = srl.return_id
      JOIN orders o ON o.id = sr.order_id AND o.tenant_id = sr.tenant_id
      JOIN products pr ON pr.id = srl.product_id
      LEFT JOIN product_categories cat ON cat.id = pr.category_id
      LEFT JOIN work_slots ws ON ws.id = o.work_slot_id
      LEFT JOIN users ag ON ag.id = o.agent_id
      WHERE sr.tenant_id = ${tenantId}
        AND sr.status = 'posted'
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        AND EXISTS (
          SELECT 1 FROM order_status_logs l
          WHERE l.order_id = o.id
            AND l.to_status = 'delivered'
            AND l.superseded_at IS NULL
            AND l.created_at >= ${from}
            AND l.created_at < ${to}
        )
      GROUP BY 1, 2, 3
    `
  ]);

  const lookup = branchLabelLookup(sources);
  const kirim: MoneyAmount[] = [];
  const naxt: MoneyAmount[] = [];
  for (const row of payments) {
    const name = branchVisibleName(row.branch, lookup);
    const amount = num(row.amount);
    if (!name || amount === 0) continue;
    kirim.push({ branch: name, amount });
    if (isCashPaymentType(row.payment_type ?? "")) naxt.push({ branch: name, amount });
  }

  const soldMap = new Map<string, PieceLine>();
  const pieceKey = (branch: string, category: string, consignment: boolean) =>
    `${branch}\u0000${category}\u0000${consignment ? "1" : "0"}`;
  for (const row of sold) {
    const branch = branchVisibleName(row.branch, lookup);
    const category = (row.category ?? "").trim();
    if (!branch || !category) continue;
    const key = pieceKey(branch, category, row.consignment === true);
    const prev = soldMap.get(key);
    soldMap.set(key, {
      branch,
      category,
      consignment: row.consignment === true,
      soldQty: (prev?.soldQty ?? 0) + num(row.qty),
      returnedQty: prev?.returnedQty ?? 0,
      sortOrder: row.sort_order
    });
  }
  for (const row of returned) {
    const branch = branchVisibleName(row.branch, lookup);
    const category = (row.category ?? "").trim();
    if (!branch || !category) continue;
    const key = pieceKey(branch, category, row.consignment === true);
    const prev = soldMap.get(key) ?? {
      branch,
      category,
      consignment: row.consignment === true,
      soldQty: 0,
      returnedQty: 0,
      sortOrder: row.sort_order
    };
    prev.returnedQty += num(row.qty);
    soldMap.set(key, prev);
  }

  return {
    branchOrder,
    kirim,
    naxt,
    debt: fold(debt, lookup),
    sales: fold(sales, lookup),
    refunds: fold(refunds, lookup),
    pieces: [...soldMap.values()]
  };
}
