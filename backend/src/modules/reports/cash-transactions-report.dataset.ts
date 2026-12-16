/**
 * Ruling: unified cash desk movements (SalesDoc `/pivot/transactions`, best-effort).
 * Sources: client_payments (confirmed), approved expenses, supplier_payments (not reversed).
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { asRecord } from "../tenant-settings/tenant-settings.shared";
import {
  resolveCurrencyEntries,
  resolvePaymentMethodEntries
} from "../tenant-settings/finance-refs";
import { cashTransactionsDeskSql } from "./cash-transactions-report.desk.pure";
import { mapCashTransactionsDisplayRow } from "./cash-transactions-report.labels.pure";

export const CASH_TRANSACTIONS_DATASET_CAP = 5000;

export type CashTransactionsPivotFilters = {
  date_from: string;
  date_to: string;
  cash_desk_id?: number;
};

/** SalesDoc `/pivot/transactions` ustunlari: raqam, klient, agent, kassa, sklad, zakaz, kim yozgan. */
export const CASH_TRANSACTIONS_PIVOT_FIELDS = [
  { id: "doc_number", label: "НОМЕР", dataType: "string" as const },
  { id: "txn_kind", label: "ТИП ОПЕРАЦИИ", dataType: "string" as const },
  { id: "occurred_at", label: "ДАТА", dataType: "date" as const },
  { id: "direction", label: "ТИП", dataType: "string" as const },
  { id: "amount", label: "СУММА", dataType: "number" as const },
  { id: "payment_method", label: "СПОСОБ ОПЛАТЫ", dataType: "string" as const },
  { id: "currency", label: "ВАЛЮТА", dataType: "string" as const },
  { id: "cash_desk", label: "КАССА", dataType: "string" as const },
  { id: "counterparty", label: "КЛИЕНТ", dataType: "string" as const },
  { id: "client_code", label: "КОД КЛИЕНТА", dataType: "string" as const },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" as const },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" as const },
  { id: "order_number", label: "ЗАКАЗ", dataType: "string" as const },
  { id: "created_by", label: "СОЗДАЛ", dataType: "string" as const },
  { id: "trade_direction", label: "НАПРАВЛЕНИЕ ТОРГОВЛИ", dataType: "string" as const },
  { id: "payment_id", label: "ИД ОПЛАТЫ", dataType: "string" as const },
  { id: "filial", label: "ФИЛИАЛ", dataType: "string" as const },
  { id: "oblast", label: "ОБЛАСТЬ", dataType: "string" as const },
  { id: "territory", label: "ЗОНА", dataType: "string" as const },
  { id: "district", label: "РАЙОН", dataType: "string" as const },
  { id: "expeditor_name", label: "ДОСТАВЩИК", dataType: "string" as const },
  { id: "expeditor_code", label: "КОД ДОСТАВЩИКА", dataType: "string" as const },
  { id: "agent_code", label: "КОД АГЕНТА", dataType: "string" as const },
  { id: "client_legal_name", label: "ЮР. НАЗВАНИЕ", dataType: "string" as const },
  { id: "city", label: "ГОРОД", dataType: "string" as const },
  { id: "client_category", label: "КАТЕГОРИЯ КЛИЕНТА", dataType: "string" as const },
  { id: "note", label: "ПРИМЕЧАНИЕ", dataType: "string" as const }
];

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function getCashTransactionsReportDataset(tenantId: number, f: CashTransactionsPivotFilters) {
  const from = new Date(f.date_from);
  const to = new Date(f.date_to);
  const paymentDesk = cashTransactionsDeskSql("p", f.cash_desk_id);
  const expenseDesk = cashTransactionsDeskSql("e", f.cash_desk_id);
  const supplierDesk = cashTransactionsDeskSql("sp", f.cash_desk_id);

  const rows = await prisma.$queryRaw<
    Array<{
      row_key: string;
      txn_id: number;
      doc_number: string | null;
      txn_kind: string;
      occurred_at: Date;
      amount: unknown;
      direction: string;
      payment_method: string | null;
      currency: string | null;
      cash_desk: string | null;
      counterparty: string | null;
      client_code: string | null;
      agent_name: string | null;
      warehouse_name: string | null;
      order_number: string | null;
      created_by: string | null;
      trade_direction: string | null;
      payment_id: string | null;
      filial: string | null;
      oblast: string | null;
      territory: string | null;
      district: string | null;
      expeditor_name: string | null;
      expeditor_code: string | null;
      agent_code: string | null;
      client_legal_name: string | null;
      city: string | null;
      client_category: string | null;
      note: string | null;
    }>
  >(Prisma.sql`
    SELECT * FROM (
      SELECT
        ('p-' || p.id::text) AS row_key,
        p.id AS txn_id,
        COALESCE(NULLIF(btrim(p.number), ''), '') AS doc_number,
        CASE p.entry_kind::text
          WHEN 'payment' THEN 'client_payment'
          WHEN 'client_expense' THEN 'client_expense'
          ELSE p.entry_kind::text
        END AS txn_kind,
        COALESCE(p.paid_at, p.received_at, p.confirmed_at, p.created_at) AS occurred_at,
        p.amount::numeric(15,2) AS amount,
        CASE WHEN p.entry_kind = 'payment' THEN 'in' ELSE 'out' END AS direction,
        p.payment_type::text AS payment_method,
        'сум'::text AS currency,
        COALESCE(cd.name, '') AS cash_desk,
        COALESCE(c.name, '') AS counterparty,
        COALESCE(c.client_code, '') AS client_code,
        COALESCE(ag.name, '') AS agent_name,
        COALESCE(wo.name, wc.name, '') AS warehouse_name,
        COALESCE(o.number, '') AS order_number,
        COALESCE(NULLIF(btrim(p.source_created_by), ''), cb.name, '') AS created_by,
        COALESCE(td.name, '') AS trade_direction,
        COALESCE(NULLIF(btrim(p.number), ''), p.id::text) AS payment_id,
        COALESCE(NULLIF(btrim(ag.branch), ''), '') AS filial,
        COALESCE(c.region, '') AS oblast,
        COALESCE(c.zone, '') AS territory,
        COALESCE(c.district, '') AS district,
        COALESCE(ex.name, '') AS expeditor_name,
        COALESCE(ex.code, '') AS expeditor_code,
        COALESCE(ag.code, '') AS agent_code,
        COALESCE(c.legal_name, '') AS client_legal_name,
        COALESCE(c.city, '') AS city,
        COALESCE(c.category, '') AS client_category,
        COALESCE(p.note, '') AS note
      FROM client_payments p
      LEFT JOIN clients c ON c.id = p.client_id
      LEFT JOIN cash_desks cd ON cd.id = p.cash_desk_id
      LEFT JOIN orders o ON o.id = p.order_id
      LEFT JOIN warehouses wo ON wo.id = o.warehouse_id
      LEFT JOIN warehouses wc ON wc.id = c.warehouse_id
      LEFT JOIN users ag ON ag.id = COALESCE(p.ledger_agent_id, o.agent_id, c.agent_id)
      LEFT JOIN users ex ON ex.id = COALESCE(p.expeditor_user_id, o.expeditor_user_id)
      LEFT JOIN users cb ON cb.id = p.created_by_user_id
      LEFT JOIN trade_directions td ON td.id = p.trade_direction_id
      WHERE p.tenant_id = ${tenantId}
        AND p.deleted_at IS NULL
        AND p.workflow_status = 'confirmed'
        AND COALESCE(p.paid_at, p.received_at, p.confirmed_at, p.created_at) >= ${from}
        AND COALESCE(p.paid_at, p.received_at, p.confirmed_at, p.created_at) <= ${to}
        ${paymentDesk}
      UNION ALL
      SELECT
        ('e-' || e.id::text),
        e.id,
        '',
        'expense',
        e.expense_date,
        e.amount::numeric(15,2),
        'out',
        ''::text,
        CASE WHEN upper(btrim(COALESCE(e.currency, ''))) IN ('UZS', 'SUM', 'СУМ', '') THEN 'сум' ELSE e.currency::text END,
        COALESCE(cd.name, ''),
        COALESCE(e.expense_type, ''),
        '',
        COALESCE(ag.name, ''),
        COALESCE(w.name, ''),
        '',
        COALESCE(cb.name, ''),
        '',
        e.id::text,
        COALESCE(NULLIF(btrim(ag.branch), ''), ''),
        '',
        '',
        '',
        '',
        '',
        COALESCE(ag.code, ''),
        '',
        '',
        '',
        COALESCE(e.note, '')
      FROM expenses e
      LEFT JOIN cash_desks cd ON cd.id = e.cash_desk_id
      LEFT JOIN users ag ON ag.id = e.agent_id
      LEFT JOIN users cb ON cb.id = e.created_by_user_id
      LEFT JOIN warehouses w ON w.id = e.warehouse_id
      WHERE e.tenant_id = ${tenantId}
        AND e.deleted_at IS NULL
        AND e.status = 'approved'
        AND e.expense_date >= ${from}
        AND e.expense_date <= ${to}
        ${expenseDesk}
      UNION ALL
      SELECT
        ('s-' || sp.id::text),
        sp.id,
        '',
        'supplier_payment',
        sp.paid_at,
        sp.amount::numeric(15,2),
        'out',
        sp.payment_method::text,
        'сум'::text,
        COALESCE(cd.name, ''),
        COALESCE(su.name, ''),
        '',
        '',
        '',
        '',
        COALESCE(cb.name, ''),
        '',
        sp.id::text,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        COALESCE(sp.comment, '')
      FROM supplier_payments sp
      LEFT JOIN suppliers su ON su.id = sp.supplier_id
      LEFT JOIN cash_desks cd ON cd.id = sp.cash_desk_id
      LEFT JOIN users cb ON cb.id = sp.created_by_user_id
      WHERE sp.tenant_id = ${tenantId}
        AND sp.reversed_at IS NULL
        AND sp.paid_at >= ${from}
        AND sp.paid_at <= ${to}
        ${supplierDesk}
    ) t
    ORDER BY t.occurred_at DESC
    LIMIT ${CASH_TRANSACTIONS_DATASET_CAP}
  `);

  const tenantRow = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  const refs = asRecord(asRecord(tenantRow?.settings).references);
  const pmEntries = resolvePaymentMethodEntries(refs, resolveCurrencyEntries(refs));

  const mapped = rows.map((r) =>
    mapCashTransactionsDisplayRow(
      {
        row_key: r.row_key,
        txn_id: r.txn_id,
        doc_number: r.doc_number ?? "",
        txn_kind: r.txn_kind,
        occurred_at: r.occurred_at.toISOString(),
        amount: num(r.amount),
        direction: r.direction,
        payment_method: r.payment_method ?? "",
        currency: r.currency ?? "",
        cash_desk: r.cash_desk ?? "",
        counterparty: r.counterparty ?? "",
        client_code: r.client_code ?? "",
        agent_name: r.agent_name ?? "",
        warehouse_name: r.warehouse_name ?? "",
        order_number: r.order_number ?? "",
        created_by: r.created_by ?? "",
        trade_direction: r.trade_direction ?? "",
        payment_id: r.payment_id ?? "",
        filial: r.filial ?? "",
        oblast: r.oblast ?? "",
        territory: r.territory ?? "",
        district: r.district ?? "",
        expeditor_name: r.expeditor_name ?? "",
        expeditor_code: r.expeditor_code ?? "",
        agent_code: r.agent_code ?? "",
        client_legal_name: r.client_legal_name ?? "",
        city: r.city ?? "",
        client_category: r.client_category ?? "",
        note: r.note ?? ""
      },
      pmEntries
    )
  );

  return {
    fields: CASH_TRANSACTIONS_PIVOT_FIELDS,
    rows: mapped,
    total: mapped.length,
    truncated: mapped.length >= CASH_TRANSACTIONS_DATASET_CAP
  };
}