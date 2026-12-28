"use client";

import Link from "next/link";
import { money, fmtDate } from "./types";
import type { ClientRow } from "./types";

export const CLIENT_TABLE_HEADERS = ["Ид клиента", "Название", "Дата добавления", "Категория", "Активный", "Сумма", "Кол-во", "Объем", "Супервайзер", "Агент", "Код агента", "Дни посещения", "Последний закуп", "Территория"];

export function clientExportRow(r: ClientRow): Array<string | number> {
  return [r.client_id, r.client_name, fmtDate(r.created_at), r.category, r.is_active ? "Да" : "Нет", r.amount, r.qty, r.volume, r.supervisor_name || "—", r.agent_name, r.agent_code, r.visit_days || "—", fmtDate(r.last_purchase_at), r.territory];
}

export function ClientsTable({ rows, selected, onToggle, onTogglePage }: { rows: ClientRow[]; selected: Set<number>; onToggle: (id: number) => void; onTogglePage: (checked: boolean) => void }) {
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.client_id));
  const someSelected = !allSelected && rows.some((r) => selected.has(r.client_id));
  return (
    <table className="w-full min-w-[1500px] text-left text-xs">
      <thead className="bg-slate-50 text-slate-600">
        <tr>
          <th className="w-8 px-2 py-2">
            <input
              type="checkbox"
              className="accent-primary"
              aria-label="Выбрать все на странице"
              checked={allSelected}
              ref={(el) => {
                if (el) el.indeterminate = someSelected;
              }}
              onChange={(e) => onTogglePage(e.target.checked)}
            />
          </th>
          {CLIENT_TABLE_HEADERS.map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.client_id} className="border-t border-slate-100">
            <td className="px-2 py-1.5">
              <input type="checkbox" className="accent-primary" aria-label={`Выбрать ${r.client_name}`} checked={selected.has(r.client_id)} onChange={() => onToggle(r.client_id)} />
            </td>
            <td className="px-2 py-1.5">{r.client_id}</td>
            <td className="px-2 py-1.5"><Link className="text-sky-700 hover:underline" href={`/clients/${r.client_id}`}>{r.client_name}</Link></td>
            <td className="px-2 py-1.5">{fmtDate(r.created_at)}</td>
            <td className="px-2 py-1.5">{r.category || "—"}</td>
            <td className="px-2 py-1.5">{r.is_active ? "Да" : "Нет"}</td>
            <td className="px-2 py-1.5">{money(r.amount)}</td>
            <td className="px-2 py-1.5">{money(r.qty)}</td>
            <td className="px-2 py-1.5">{money(r.volume)}</td>
            <td className="px-2 py-1.5">{r.supervisor_name || "—"}</td>
            <td className="px-2 py-1.5">{r.agent_name || "—"}</td>
            <td className="px-2 py-1.5">{r.agent_code || "—"}</td>
            <td className="px-2 py-1.5">{r.visit_days || "—"}</td>
            <td className="px-2 py-1.5">{fmtDate(r.last_purchase_at)}</td>
            <td className="px-2 py-1.5">{r.territory || "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
