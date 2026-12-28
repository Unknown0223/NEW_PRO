"use client";

import Link from "next/link";
import type { PaymentHistoryVersion } from "./build-payment-history-versions";
import {
  PaymentHistoryStatusBadge,
  workflowStatusTone
} from "./payment-history-detail-utils";

type RowDef = {
  label: string;
  key: keyof PaymentHistoryVersion;
  isStatus?: boolean;
  isDate?: boolean;
  isLink?: boolean;
  shaded?: boolean;
};

const rows: RowDef[] = [
  { label: "Дата", key: "date", isDate: true },
  { label: "Клиенты", key: "client", isLink: true },
  { label: "Агент", key: "agent" },
  { label: "Статус", key: "status", isStatus: true },
  { label: "ID", key: "id" },
  { label: "Сумма", key: "sum" },
  { label: "Дата оплаты", key: "paidAt", isDate: true },
  { label: "Дата создания", key: "createdAt", isDate: true },
  { label: "Баланс клиента", key: "clientBalance", shaded: true },
  { label: "Способ оплаты", key: "paymentMethod" },
  { label: "Канал перечисления", key: "transferChannel" },
  { label: "Тип выплаты дохода", key: "incomeType" },
  { label: "Направление торговли", key: "tradeDirection" },
  { label: "Касса", key: "cashDesk" },
  { label: "Экспедитор", key: "expeditor", shaded: true },
  { label: "Подтверждение", key: "confirmation" },
  { label: "Кто создал", key: "createdBy" },
  { label: "Кто изменил", key: "updatedBy" },
  { label: "Распределено / остаток", key: "allocated" },
  { label: "Комментарий", key: "comment" },
  { label: "Связанный заказ", key: "linkedOrder" }
];

export function PaymentHistoryVersionsTable({ versions }: { versions: PaymentHistoryVersion[] }) {
  if (versions.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500 shadow-sm">
        Нет данных для отображения.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl bg-white p-6 shadow-[0_1px_4px_rgba(15,52,56,0.08)]">
      <table className="w-full border-collapse text-[14px]">
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              className={`border border-slate-200 ${row.shaded ? "bg-slate-50" : ""}`}
            >
              <td className="w-[240px] border border-slate-200 px-4 py-2 text-[14px] text-slate-400">
                {row.label}
              </td>
              {versions.map((version, idx) => {
                const value = String(version[row.key] ?? "");
                const hasValue = value.trim().length > 0;
                const clientHref =
                  row.isLink && version.clientId ? `/clients/${version.clientId}` : null;

                return (
                  <td
                    key={idx}
                    className="min-w-[220px] border border-slate-200 px-4 py-2 align-top text-slate-700"
                  >
                    {row.isStatus && hasValue ? (
                      <PaymentHistoryStatusBadge tone={workflowStatusTone(version.statusKey)}>
                        {version.status}
                      </PaymentHistoryStatusBadge>
                    ) : row.isLink && hasValue && clientHref ? (
                      <Link
                        href={clientHref}
                        className="text-[var(--salec-color-status-success)] underline-offset-2 hover:underline"
                      >
                        {value}
                      </Link>
                    ) : row.isDate && hasValue ? (
                      <span className="font-semibold text-[var(--salec-color-action-primary)]">{value}</span>
                    ) : hasValue ? (
                      value
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
