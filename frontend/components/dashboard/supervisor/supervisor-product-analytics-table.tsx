"use client";

import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { coerceExcelAoa } from "@/lib/excel-cell-value.pure";
import { formatNumberGrouped } from "@/lib/format-numbers";
import {
  SupervisorEnterpriseToolbar
} from "./supervisor-enterprise-ui";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableFrame,
  DataTableHead,
  DataTableHeader,
  DataTableRow,
  DataTableSurface,
  NumericCell,
  StatusBadge
} from "@/components/design-system";
import * as XLSX from "xlsx";

export type ProductAnalyticsRow = {
  dimension: string;
  share_pct: number;
  revenue: string;
  quantity: string;
  akb: number;
};

export function SupervisorProductAnalyticsTable({
  rows,
  dimensionLabel
}: {
  rows: ProductAnalyticsRow[];
  /** Sarlavha ustuni: «Категория» / «Группа» / «Бренд» */
  dimensionLabel: string;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.dimension.toLowerCase().includes(q));
  }, [rows, search]);

  const exportExcel = () => {
    const aoa = [
      [dimensionLabel, "Доля %", "Сумма", "Объем", "АКБ"],
      ...filtered.map((r) => [r.dimension, r.share_pct, r.revenue, r.quantity, r.akb])
    ];
    const ws = XLSX.utils.aoa_to_sheet(coerceExcelAoa(aoa));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Показатели");
    XLSX.writeFile(wb, "klyuchevye-pokazateli.xlsx");
  };

  const table = (
    <DataTableFrame density="comfortable">
      <DataTable>
        <DataTableHeader>
          <DataTableRow className="bg-muted/80 hover:bg-muted/80 dark:bg-muted/50">
            <DataTableHead className="px-5 uppercase tracking-wider text-muted-foreground">
              {dimensionLabel}
            </DataTableHead>
            <DataTableHead className="px-5 text-right uppercase tracking-wider text-muted-foreground">
              Доля
            </DataTableHead>
            <DataTableHead className="px-5 text-right uppercase tracking-wider text-muted-foreground">
              Сумма
            </DataTableHead>
            <DataTableHead className="px-5 text-right uppercase tracking-wider text-muted-foreground">
              Объем
            </DataTableHead>
            <DataTableHead className="px-5 text-right uppercase tracking-wider text-muted-foreground">
              АКБ
            </DataTableHead>
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          {filtered.map((row, i) => (
            <DataTableRow
              key={`${row.dimension}-${i}`}
              className="hover:bg-[color-mix(in_srgb,var(--salec-color-action-primary)_6%,transparent)]"
            >
              <DataTableCell className="px-5 font-medium text-foreground">
                {row.dimension}
              </DataTableCell>
              <DataTableCell className="px-5 text-right">
                <StatusBadge tone="bonus">{row.share_pct}%</StatusBadge>
              </DataTableCell>
              <NumericCell className="px-5 font-semibold">
                {formatNumberGrouped(row.revenue, { maxFractionDigits: 2 })}
              </NumericCell>
              <NumericCell className="px-5" tone="muted">
                {formatNumberGrouped(row.quantity, { maxFractionDigits: 3 })}
              </NumericCell>
              <DataTableCell className="px-5 text-right">
                <StatusBadge tone="info" className="gap-1">
                  <Users className="h-3 w-3" aria-hidden />
                  {row.akb}
                </StatusBadge>
              </DataTableCell>
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTable>
    </DataTableFrame>
  );

  const mobileCards = (
    <ul className="space-y-2">
      {filtered.map((row, i) => (
        <li
          key={`m-${row.dimension}-${i}`}
          className="rounded-lg border border-border bg-card p-3 text-sm"
        >
          <p className="font-medium text-foreground">{row.dimension}</p>
          <dl className="mt-2 grid grid-cols-2 gap-1 text-xs text-muted-foreground">
            <div>
              Доля: <StatusBadge tone="bonus">{row.share_pct}%</StatusBadge>
            </div>
            <div className="tabular-nums text-right text-foreground">
              {formatNumberGrouped(row.revenue, { maxFractionDigits: 2 })}
            </div>
            <div className="tabular-nums">
              {formatNumberGrouped(row.quantity, { maxFractionDigits: 3 })}
            </div>
            <div className="text-right">АКБ {row.akb}</div>
          </dl>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-0">
      <SupervisorEnterpriseToolbar
        search={search}
        onSearchChange={setSearch}
        onExcel={exportExcel}
        totalCount={filtered.length}
      />
      <DataTableSurface
        empty={filtered.length === 0}
        emptyTitle="Нет данных"
        table={table}
        mobileCards={mobileCards}
      />
    </div>
  );
}

export function analyticsDimensionLabel(tab: string): string {
  if (tab === "group") return "Группа";
  if (tab === "brand") return "Бренд";
  return "Категория";
}
