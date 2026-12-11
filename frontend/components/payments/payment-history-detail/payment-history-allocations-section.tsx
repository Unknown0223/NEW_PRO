"use client";

import { formatPaymentHistoryDateTime } from "@/components/payments/payment-history-detail/payment-history-detail-utils";
import { formatNumberGrouped } from "@/lib/format-numbers";
import type { PaymentDetailPayload } from "@/lib/payment-detail-types";
import Link from "next/link";

export function PaymentHistoryAllocationsSection({ data }: { data: PaymentDetailPayload }) {
  if (data.allocations.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500 shadow-sm">
        Распределение по заказам отсутствует. Используйте «Распределить по заказам» для FIFO-закрытия долгов.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[480px] border-collapse text-sm">
        <thead className="bg-slate-50 text-left text-xs text-slate-500">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Заказ</th>
            <th className="px-4 py-2.5 text-right font-semibold">Сумма</th>
            <th className="px-4 py-2.5 font-semibold">Дата</th>
          </tr>
        </thead>
        <tbody>
          {data.allocations.map((a) => (
            <tr key={a.id} className="border-t border-slate-100">
              <td className="px-4 py-2">
                <Link
                  className="font-mono text-[var(--salec-color-status-success)] underline-offset-2 hover:underline"
                  href={`/orders/${a.order_id}`}
                >
                  {a.order_number}
                </Link>
              </td>
              <td className="px-4 py-2 text-right font-medium tabular-nums">
                {formatNumberGrouped(a.amount, { maxFractionDigits: 2 })}
              </td>
              <td className="px-4 py-2 whitespace-nowrap text-xs text-slate-500">
                {formatPaymentHistoryDateTime(a.created_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
