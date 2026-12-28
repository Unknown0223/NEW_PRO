"use client";

import { useMemo } from "react";
import { categoryCards, pct, type CategorySummaryRow } from "../client-sales-sdc/types";
import { money } from "./types";

export function Cs2CategoryCards({ rows }: { rows: CategorySummaryRow[] | undefined }) {
  const cards = useMemo(() => (rows && rows.length > 0 ? categoryCards(rows) : []), [rows]);
  if (cards.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" data-testid="cs2-category-cards">
      {cards.map((c) => (
        <div key={c.name} className="rounded-lg border bg-card px-3 py-2 shadow-sm">
          <div className="truncate text-xs text-muted-foreground" title={c.name}>{c.name}</div>
          <div className="text-xl font-semibold tabular-nums">{pct(c.akb, c.okb).replace(" %", "%")}</div>
          <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
            <span>ОКБ {c.okb}</span>
            <span>АКБ {c.akb}</span>
          </div>
          <div className="text-[11px] tabular-nums text-foreground">{money(c.amount)}</div>
        </div>
      ))}
    </div>
  );
}
