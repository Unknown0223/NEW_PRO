"use client";

import { Check, CheckCircle2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { AiAction, AiDenied } from "@/components/assistant/types";
import { displayDeniedReason, displayTableColumn } from "@/components/assistant/table-display";
import { cn } from "@/lib/utils";

export function ActionCard({
  action,
  resolved,
  busy,
  onConfirm,
  onCancel
}: {
  action: AiAction;
  resolved?: "done" | "cancelled";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const columns = action.columns.map(displayTableColumn);

  return (
    <div className="mt-4 rounded-2xl border border-[#f0d59c] bg-[#fffaf0] p-4 dark:border-[#6b5526] dark:bg-[#2d2718]">
      <div className="flex items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#e09b25]/20 text-[var(--ai-amber)]">
          <ShieldCheck size={17} />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-bold text-[var(--ai-text)]">{action.title}</p>
          <p className="mt-0.5 text-[11px] text-[var(--ai-muted)]">{action.summary}</p>
          {action.requiresSecondApprover ? (
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#fdecc8] px-2 py-0.5 text-[9.5px] font-semibold text-[#8a5a00] dark:bg-[#3a2f18] dark:text-[#f0c987]">
              <ShieldAlert size={10} /> Ikkinchi tasdiqlovchi kerak
            </p>
          ) : null}
        </div>
      </div>
      {action.changes?.length ? (
        <div className="mt-3 space-y-1 rounded-xl border border-[#f0d59c] bg-white/60 px-3 py-2 dark:border-[#6b5526] dark:bg-black/20">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ai-muted)]">
            O‘zgarish (eski → yangi)
          </p>
          {action.changes.map((change, i) => (
            <div key={`${change.field}-${i}`} className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-medium text-[var(--ai-muted)]">{change.field}:</span>
              <span className="rounded bg-[#f6e3e3] px-1.5 py-0.5 font-mono text-[10.5px] text-[#a33a3a] line-through decoration-[#a33a3a]/40 dark:bg-[#3a2222] dark:text-[#f0a5a5]">
                {change.from}
              </span>
              <span className="text-[var(--ai-muted)]">→</span>
              <span className="rounded bg-[#e3f4e9] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#1c7a45] dark:bg-[#1d3427] dark:text-[#8fe0b0]">
                {change.to}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {action.rows?.length ? (
        <div className="mt-3 overflow-x-auto rounded-xl border border-[#f0d59c] dark:border-[#6b5526]">
          <table className="w-full min-w-[280px] text-left text-[11px]">
            <thead>
              <tr>
                {columns.map((col, i) => (
                  <th
                    key={`${col}-${i}`}
                    className="border-b border-[#f0d59c] px-3 py-2 font-semibold text-[var(--ai-muted)] dark:border-[#6b5526]"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {action.rows.map((row, ri) => (
                <tr key={ri} className="border-b border-[#f0d59c] last:border-b-0 dark:border-[#6b5526]">
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={cn(
                        "px-3 py-2",
                        ci === 0 ? "font-medium text-[var(--ai-muted)]" : "font-semibold text-[var(--ai-text)]"
                      )}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="mt-2.5 text-[10px] leading-relaxed text-[var(--ai-muted)]">
        Amal faqat bitta martalik token bilan bajariladi va ruxsat bo‘yicha tekshiriladi. Tasdiqlang
        yoki bekor qiling.
      </p>
      {resolved ? (
        <div
          className={cn(
            "mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold",
            resolved === "done"
              ? "bg-[var(--ai-teal-soft)] text-[var(--ai-teal)]"
              : "bg-[var(--ai-surface-2)] text-[var(--ai-muted)]"
          )}
        >
          {resolved === "done" ? <CheckCircle2 size={14} /> : <X size={14} />}
          {resolved === "done"
            ? "Amal bajarildi va audit jurnaliga yozildi"
            : "Amal bekor qilindi — hech narsa o‘zgarmadi"}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="flex items-center gap-1.5 rounded-xl bg-[#e09b25] px-3.5 py-2 text-[11px] font-bold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            <Check size={14} /> Tasdiqlash
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="flex items-center gap-1.5 rounded-xl border border-[#e6cf9e] bg-white/60 px-3.5 py-2 text-[11px] font-semibold text-[var(--ai-muted)] transition hover:bg-white disabled:opacity-50 dark:bg-transparent"
          >
            <X size={14} /> Bekor qilish
          </button>
        </div>
      )}
    </div>
  );
}

export function DeniedBanner({ denied }: { denied: AiDenied[] }) {
  if (!denied.length) return null;
  return (
    <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/50 dark:bg-amber-950/40">
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
        <div className="text-[11px] text-amber-800 dark:text-amber-200">
          <p className="font-semibold">Ruxsat cheklangan:</p>
          <ul className="mt-1 list-inside list-disc text-[10.5px]">
            {denied.map((d) => (
              <li key={`${d.tool}-${d.reason}`}>{displayDeniedReason(d.reason)}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
