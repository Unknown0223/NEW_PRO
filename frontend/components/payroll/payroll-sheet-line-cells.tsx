"use client";

import { PencilLine } from "lucide-react";
import { money } from "@/lib/payroll/payroll-api";
import {
  isSheetManualYellow,
  sumLineAmounts,
  type AllowanceSheetSlot,
  type PayrollRecordFocus
} from "@/lib/payroll/payroll-record-dialog.logic";
import { cn } from "@/lib/utils";
import type { SheetColumn, SheetRow } from "@/components/payroll/payroll-sheet-table";

const TD = "whitespace-nowrap border-b border-border/50 px-3 py-2.5 text-[12.5px]";
const NUM = "text-right tabular-nums";
const DASH = <span className="text-muted-foreground/40">—</span>;

type OnOpen = (row: SheetRow, focus?: PayrollRecordFocus) => void;

export function SheetLineCell({ row, col, onOpen }: { row: SheetRow; col: SheetColumn; onOpen: OnOpen }) {
  const v = row.lines[String(col.id)];
  const override = row.overrides.includes(col.id);
  const yellow = isSheetManualYellow({ columnCalcType: col.calc_type, isOverride: override });
  const reason = override ? "Изменено вручную" : col.calc_type === "manual" ? "Без формулы — вручную" : "Открыть детали статьи";
  return (
    <td
      className={cn(TD, NUM, yellow && "bg-amber-50 dark:bg-amber-950/30", "cursor-pointer hover:underline")}
      title={reason}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(row, col.id);
      }}
    >
      {v ? money(v) : DASH}
      {override ? <PencilLine className="ml-1 inline size-3 text-amber-600" /> : null}
    </td>
  );
}

export function SheetAllowancesTotalCell({ row, onOpen }: { row: SheetRow; onOpen: OnOpen }) {
  return (
    <td
      className={cn(TD, NUM, "cursor-pointer font-medium text-[var(--salec-color-status-success)] hover:underline dark:text-[var(--salec-color-action-primary)]")}
      title="Все надбавки — карточки"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(row, "allowances");
      }}
    >
      {money(row.allowances_total)}
    </td>
  );
}

export function SheetKpiTotalCell({ row, ids, onOpen }: { row: SheetRow; ids: number[]; onOpen: OnOpen }) {
  const v = sumLineAmounts(row.lines, ids);
  const override = ids.some((id) => row.overrides.includes(id));
  return (
    <td
      className={cn(TD, NUM, override && "bg-amber-50 dark:bg-amber-950/30", "cursor-pointer font-medium hover:underline")}
      title="KPI по группам — в модале отдельно"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(row, "kpi");
      }}
    >
      {v ? money(v) : DASH}
      {override ? <PencilLine className="ml-1 inline size-3 text-amber-600" /> : null}
    </td>
  );
}

export function renderAllowDetailCells(row: SheetRow, slots: AllowanceSheetSlot<SheetColumn>[], onOpen: OnOpen) {
  return slots.map((s) =>
    s.type === "item" ? (
      <SheetLineCell key={s.col.id} row={row} col={s.col} onOpen={onOpen} />
    ) : (
      <SheetKpiTotalCell key="kpi-total" row={row} ids={s.cols.map((c) => c.id)} onOpen={onOpen} />
    )
  );
}
