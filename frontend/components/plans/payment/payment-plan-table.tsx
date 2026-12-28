"use client";

import { money } from "@/lib/payroll/payroll-api";
import { cn } from "@/lib/utils";
import type { PaymentPlanRow } from "./payment-plan-api";

function pctClass(pct: number, plan: number): string {
  if (plan <= 0) return "text-slate-400";
  if (pct < 60) return "text-rose-600";
  if (pct < 100) return "text-amber-600";
  return "text-[var(--salec-color-action-primary)]";
}

export function PaymentPlanTable({
  rows,
  drafts,
  branchName,
  canWrite,
  onDraft
}: {
  rows: PaymentPlanRow[];
  drafts: Record<number, string>;
  branchName: (raw: string | null) => string;
  canWrite: boolean;
  onDraft: (userId: number, value: string) => void;
}) {
  if (!rows.length) {
    return (
      <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        Агенты не найдены
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Агент</th>
            <th className="px-3 py-2 text-left font-medium">Филиал</th>
            <th className="px-3 py-2 text-left font-medium">Супервайзер</th>
            <th className="px-3 py-2 text-right font-medium">План оплаты</th>
            <th className="px-3 py-2 text-right font-medium">Факт оплаты</th>
            <th className="px-3 py-2 text-right font-medium">Выполнение</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const draft = drafts[r.user_id];
            const changed = draft !== undefined;
            return (
              <tr key={r.user_id} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="px-3 py-1.5">
                  <span
                    className={cn("font-medium text-slate-800", !r.is_active && "text-rose-600")}
                  >
                    {r.name}
                  </span>
                  {!r.is_active ? (
                    <span className="ml-1 text-[11px] text-rose-500">(неактивен)</span>
                  ) : null}
                </td>
                <td className="px-3 py-1.5 text-slate-600">{branchName(r.branch)}</td>
                <td className="px-3 py-1.5 text-slate-600">{r.supervisor_name ?? "—"}</td>
                <td className="px-3 py-1.5 text-right">
                  {canWrite ? (
                    <input
                      inputMode="numeric"
                      aria-label={`План оплаты: ${r.name}`}
                      className={cn(
                        "h-8 w-40 rounded-md border border-slate-200 px-2 text-right tabular-nums outline-none focus:border-[var(--salec-color-action-primary)]",
                        changed && "border-amber-400 bg-amber-50"
                      )}
                      value={changed ? draft : r.plan ? money(r.plan) : ""}
                      placeholder="0"
                      onChange={(e) => onDraft(r.user_id, e.target.value)}
                    />
                  ) : (
                    <span className="tabular-nums">{money(r.plan)}</span>
                  )}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums text-slate-700">
                  {money(r.fact)}
                </td>
                <td
                  className={cn(
                    "px-3 py-1.5 text-right font-semibold tabular-nums",
                    pctClass(r.pct, r.plan)
                  )}
                >
                  {r.plan > 0 ? `${money(r.pct, 1)}%` : "нет плана"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
