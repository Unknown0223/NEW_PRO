"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { formatNumberGrouped } from "@/lib/format-numbers";

export type ExpenseDetail = {
  id: number;
  expense_type: string;
  amount: string;
  currency: string;
  status: string;
  note: string | null;
  expense_date: string;
  agent_name: string | null;
  warehouse_name: string | null;
  created_by_name: string | null;
  approved_by_name: string | null;
  rejection_note: string | null;
  created_at: string;
  deleted_at: string | null;
  deleted_by_name: string | null;
  delete_reason_ref: string | null;
  source_type: string;
  source_id: number | null;
};

function line(label: string, value: string | null | undefined) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span>{value?.trim() ? value : "—"}</span>
    </div>
  );
}

function when(raw: string | null | undefined): string {
  if (!raw) return "—";
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? raw : d.toLocaleString();
}

export function ExpenseDetailDialog({
  open,
  row,
  typeLabel,
  statusLabel,
  onClose
}: {
  open: boolean;
  row: ExpenseDetail | null;
  typeLabel: (stored: string) => string;
  statusLabel: (status: string) => string;
  onClose: () => void;
}) {
  const history = row
    ? [
        `Создан: ${when(row.created_at)}${row.created_by_name ? ` · ${row.created_by_name}` : ""}`,
        row.approved_by_name ? `Решение: ${statusLabel(row.status)} · ${row.approved_by_name}` : null,
        row.rejection_note ? `Причина отказа: ${row.rejection_note}` : null,
        row.deleted_at
          ? `Архив: ${when(row.deleted_at)}${row.deleted_by_name ? ` · ${row.deleted_by_name}` : ""}${row.delete_reason_ref ? ` · ${row.delete_reason_ref}` : ""}`
          : null,
        row.source_type && row.source_type !== "manual"
          ? `Источник: ${row.source_type}${row.source_id != null ? ` #${row.source_id}` : ""}`
          : null
      ].filter((x): x is string => Boolean(x))
    : [];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Расход {row ? `#${row.id}` : ""}</DialogTitle>
        </DialogHeader>
        {row ? (
          <div className="space-y-3">
            {line("Тип", typeLabel(row.expense_type))}
            {line("Сумма", `${formatNumberGrouped(row.amount, { maxFractionDigits: 2 })} ${row.currency}`)}
            {line("Статус", statusLabel(row.status))}
            {line("Дата", when(row.expense_date))}
            {line("Агент", row.agent_name)}
            {line("Склад", row.warehouse_name)}
            {line("Комментарий", row.note)}
            <div className="border-t pt-3">
              <p className="mb-2 text-sm font-medium">История</p>
              <ul className="space-y-1 text-sm">
                {history.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
