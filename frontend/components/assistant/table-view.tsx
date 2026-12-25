"use client";

import { Copy } from "lucide-react";
import type { AiTableResult } from "@/components/assistant/types";
import { displayTableColumn, emptyTableMessage } from "@/components/assistant/table-display";
import { cn } from "@/lib/utils";

function toneForCell(cell: string) {
  if (/kritik|xavf|kechik|tasdiq kutmoqda|kutilmoqda|критич|риск|просроч|ожидает подтвержд|ожидается/i.test(cell)) {
    return "text-[#d97746]";
  }
  if (/kam|ogohlantir|limit|мало|предупред|лимит/i.test(cell)) return "text-[var(--ai-amber)]";
  if (/yetarli|o‘sish|tasdiqlangan|yetkazildi|barqaror|bajarildi|достаточно|рост|подтвержд|доставлен|стабильн|выполнен/i.test(cell)) {
    return "text-[var(--ai-teal)]";
  }
  return "text-[var(--ai-muted)]";
}

export function TableView({
  table,
  onCopy
}: {
  table: AiTableResult;
  onCopy?: (t: AiTableResult) => void;
}) {
  const columns = table.columns.map(displayTableColumn);
  const empty = table.rows.length === 0;

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--ai-line)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ai-line)] bg-[var(--ai-surface-2)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-[12px] font-semibold text-[var(--ai-text)]">{table.title}</p>
          <span className="shrink-0 rounded-full bg-[var(--ai-surface)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--ai-faint)]">
            {table.rows.length} строк
          </span>
        </div>
        <div className="flex items-center gap-2">
          {table.summary ? (
            <span className="hidden text-[10px] text-[var(--ai-faint)] sm:inline">{table.summary}</span>
          ) : null}
          {onCopy && !empty ? (
            <button
              type="button"
              onClick={() => onCopy(table)}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--ai-line)] bg-[var(--ai-surface)] px-2 py-1 text-[9.5px] font-semibold text-[var(--ai-muted)] transition hover:text-[var(--ai-teal)]"
            >
              <Copy size={11} /> Копировать таблицу
            </button>
          ) : null}
        </div>
      </div>
      {empty ? (
        <p className="px-4 py-4 text-[11.5px] text-[var(--ai-muted)]">{emptyTableMessage(table.title)}</p>
      ) : (
        <div className="ai-scroll overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-left text-[11.5px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-[var(--ai-faint)]">
                {columns.map((col, i) => (
                  <th
                    key={`${col}-${i}`}
                    className="whitespace-nowrap border-b border-[var(--ai-line)] px-4 py-2 font-semibold"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, ri) => (
                <tr key={ri} className="transition-colors hover:bg-[var(--ai-surface-2)]">
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={cn(
                        "whitespace-nowrap border-b border-[var(--ai-line)] px-4 py-2.5 last:border-b-0",
                        ci === 0 ? "font-semibold text-[var(--ai-text)]" : toneForCell(cell)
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
      )}
      {table.truncated ? (
        <div className="border-t border-[var(--ai-line)] bg-[var(--ai-surface-2)] px-4 py-2 text-[10.5px] text-[var(--ai-muted)]">
          Строки ограничены. Для полных данных используйте экспорт.
        </div>
      ) : null}
    </div>
  );
}
