/**
 * Ruling: expense document grain (reuses GET /expenses list).
 */
import { listExpenses } from "../expenses/expenses.list";
import type { ExpenseListQuery } from "../expenses/expenses.types";
import type { ScopedReportActor } from "../access/access-agent-scope";
import {
  expenseSourceTypeLabel,
  expenseStatusLabel,
  expenseTypeLabel
} from "./pivot-display-labels.pure";

export const EXPENSES_PIVOT_DATASET_CAP = 5000;

export const EXPENSES_PIVOT_FIELDS = [
  { id: "id", label: "ИД", dataType: "number" as const },
  { id: "expense_type", label: "ТИП", dataType: "string" as const },
  { id: "expense_date", label: "ДАТА", dataType: "date" as const },
  { id: "amount", label: "СУММА", dataType: "number" as const },
  { id: "currency", label: "ВАЛЮТА", dataType: "string" as const },
  { id: "status", label: "СТАТУС", dataType: "string" as const },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" as const },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" as const },
  { id: "note", label: "ПРИМЕЧАНИЕ", dataType: "string" as const },
  { id: "source_type", label: "ИСТОЧНИК", dataType: "string" as const }
];

function num(v: string): number {
  const n = Number.parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export async function getExpensesPivotDataset(tenantId: number, q: ExpenseListQuery, actor?: ScopedReportActor) {
  const capped: ExpenseListQuery = { ...q, page: 1, limit: EXPENSES_PIVOT_DATASET_CAP };
  const result = await listExpenses(tenantId, capped, actor);
  const truncated = result.total > result.data.length;
  const rows = result.data.map((r) => ({
    id: r.id,
    expense_type: expenseTypeLabel(r.expense_type),
    expense_date: r.expense_date,
    amount: num(r.amount),
    currency: r.currency,
    status: expenseStatusLabel(r.status),
    agent_name: r.agent_name ?? "",
    warehouse_name: r.warehouse_name ?? "",
    note: r.note ?? "",
    source_type: expenseSourceTypeLabel(r.source_type)
  }));
  return { fields: EXPENSES_PIVOT_FIELDS, rows, total: result.total, truncated };
}