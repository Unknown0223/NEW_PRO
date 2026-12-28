"use client";

import { money, pctFromOkb } from "./types";
import type { AgentRow } from "./types";

export type TerritoryRow = { n: number; territory: string; akb: number; okb: number | null; qty: number; volume: number; amount: number };

export const TERRITORY_HEADERS = ["№", "Территория", "АКБ", "ОКБ", "% от ОКБ", "Кол-во", "Объем", "Сумма"];
export const AGENT_HEADERS = ["Агент", "АКБ", "ОКБ", "% от ОКБ", "Кол-во", "Объем", "Сумма продаж"];

export function TerritoryTable({ rows }: { rows: TerritoryRow[] }) {
  return (
    <table className="w-full min-w-[800px] text-left text-xs">
      <thead className="bg-slate-50"><tr>{TERRITORY_HEADERS.map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 ? <tr><td className="p-4 text-muted-foreground" colSpan={8}>Нет строк.</td></tr> : rows.map((r) => (
          <tr key={r.territory} className="border-t"><td className="px-2 py-1.5">{r.n}</td><td className="px-2 py-1.5">{r.territory}</td><td className="px-2 py-1.5">{r.akb}</td><td className="px-2 py-1.5">{r.okb ?? "—"}</td><td className="px-2 py-1.5">{pctFromOkb(r.akb, r.okb)}</td><td className="px-2 py-1.5">{money(r.qty)}</td><td className="px-2 py-1.5">{money(r.volume)}</td><td className="px-2 py-1.5">{money(r.amount)}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

export function AgentsTable({ rows }: { rows: AgentRow[] }) {
  return (
    <table className="w-full min-w-[800px] text-left text-xs">
      <thead className="bg-slate-50"><tr>{AGENT_HEADERS.map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 ? <tr><td className="p-4 text-muted-foreground" colSpan={7}>Нет строк.</td></tr> : rows.map((r) => (
          <tr key={`${r.agent_code}-${r.agent_name}`} className="border-t"><td className="px-2 py-1.5">{r.agent_name || "—"}</td><td className="px-2 py-1.5">{r.akb}</td><td className="px-2 py-1.5">{r.okb}</td><td className="px-2 py-1.5">{Number.isFinite(r.akb_percent) ? r.akb_percent : 0}</td><td className="px-2 py-1.5">{money(r.qty)}</td><td className="px-2 py-1.5">{money(r.volume)}</td><td className="px-2 py-1.5">{money(r.amount)}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
