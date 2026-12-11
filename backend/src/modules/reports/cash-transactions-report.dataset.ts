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

export const CASH_TRANSACTIONS_PIVOT_FIELDS = [
  { id: "txn_id", label: "ИД", dataType: "number" as const },
  { id: "txn_kind", label: "ТИП ОПЕРАЦИИ", dataType: "string" as const },
  { id: "occurred_at", label: "ДАТА", dataType: "date" as const },
  { id: "amount", label: "СУММА", dataType: "number" as const },
  { id: "direction", label: "НАПРАВЛЕНИЕ", dataType: "string" as const },
  { id: "payment_method", label: "СПОСОБ", dataType: "string" as const },
  { id: "cash_desk_id", label: "ИД КАССЫ", dataType: "number" as const },
  { id: "counterparty", label: "КОНТРАГЕНТ", dataType: "string" as const },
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
      txn_id: number;
      txn_kind: string;
      occurred_at: Date;
      amount: unknown;
      direction: string;
      payment_method: string | null;
      cash_desk_id: number | null;
      counterparty: string | null;
      note: string | null;
    }>
  >(Prisma.sql`
    SELECT * FROM (
      SELECT
        p.id AS txn_id,
        CASE p.entry_kind::text
          WHEN 'payment' THEN 'client_payment'
          WHEN 'client_expense' THEN 'client_expense'
          ELSE p.entry_kind::text
        END AS txn_kind,
        COALESCE(p.paid_at, p.received_at, p.confirmed_at, p.created_at) AS occurred_at,
        p.amount::numeric(15,2) AS amount,
        CASE WHEN p.entry_kind = 'payment' THEN 'in' ELSE 'out' END AS direction,
        p.payment_type::text AS payment_method,
        p.cash_desk_id,
        c.name AS counterparty,
        COALESCE(p.note, '') AS note
      FROM client_payments p
      LEFT JOIN clients c ON c.id = p.client_id
      WHERE p.tenant_id = ${tenantId}
        AND p.deleted_at IS NULL
        AND p.workflow_status = 'confirmed'
        AND COALESCE(p.paid_at, p.received_at, p.confirmed_at, p.created_at) >= ${from}
        AND COALESCE(p.paid_at, p.received_at, p.confirmed_at, p.created_at) <= ${to}
        ${paymentDesk}
      UNION ALL
      SELECT
        e.id,
        'expense',
        e.expense_date,
        e.amount::numeric(15,2),
        'out',
        ''::text,
        e.cash_desk_id,
        COALESCE(e.expense_type, ''),
        CASE
          WHEN NULLIF(btrim(COALESCE(e.currency, '')), '') IS NULL THEN COALESCE(e.note, '')
          WHEN NULLIF(btrim(COALESCE(e.note, '')), '') IS NULL THEN e.currency::text
          ELSE e.currency::text || ' · ' || e.note
        END
      FROM expenses e
      WHERE e.tenant_id = ${tenantId}
        AND e.deleted_at IS NULL
        AND e.status = 'approved'
        AND e.expense_date >= ${from}
        AND e.expense_date <= ${to}
        ${expenseDesk}
      UNION ALL
      SELECT
        sp.id,
        'supplier_payment',
        sp.paid_at,
        sp.amount::numeric(15,2),
        'out',
        sp.payment_method::text,
        sp.cash_desk_id,
        COALESCE(su.name, ''),
        COALESCE(sp.comment, '')
      FROM supplier_payments sp
      LEFT JOIN suppliers su ON su.id = sp.supplier_id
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
        txn_id: r.txn_id,
        txn_kind: r.txn_kind,
        occurred_at: r.occurred_at.toISOString(),
        amount: num(r.amount),
        direction: r.direction,
        payment_method: r.payment_method ?? "",
        cash_desk_id: r.cash_desk_id ?? 0,
        counterparty: r.counterparty ?? "",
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