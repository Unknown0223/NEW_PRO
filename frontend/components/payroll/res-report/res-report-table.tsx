"use client";

import { useState } from "react";
import { Columns3, Maximize2, Minimize2, Tag } from "lucide-react";
import {
  RES_PALETTE,
  buildAllExpanded,
  countVisibleDataCols,
  isAllExpanded,
  type FilteredResView,
  type ResExpandState,
  type ResReportView
} from "@/lib/payroll/res-report-types";
import { fmtDateTime } from "@/lib/payroll/payroll-api";
import { cn } from "@/lib/utils";
import { ResReportGridBody } from "./res-report-grid-body";
import { ResReportGridHead } from "./res-report-grid-head";

type BlockToggleDef = {
  id: Exclude<keyof ResExpandState, "kpi"> | "kpi_all";
  label: string;
  tagId: string;
};

const BLOCK_TOGGLES: BlockToggleDef[] = [
  { id: "attendance", label: "Табель (1–31)", tagId: "attendance" },
  { id: "grid", label: "Оклад setka", tagId: "salary_grid" },
  { id: "kpi_all", label: "KPI детали", tagId: "kpi" },
  { id: "total", label: "Тотал KPI", tagId: "kpi_total" },
  { id: "clients", label: "АКБ", tagId: "clients" },
  { id: "payroll", label: "Ойлик детали", tagId: "payroll" },
  { id: "delivery", label: "Доставка детали", tagId: "delivery" }
];

export function ResReportTable({
  view,
  filtered,
  expanded,
  onExpandedChange
}: {
  view: ResReportView;
  filtered: FilteredResView;
  expanded: ResExpandState;
  onExpandedChange: (next: ResExpandState) => void;
}) {
  const [showLetters, setShowLetters] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [activeRowKey, setActiveRowKey] = useState<string | null>(null);

  const K = view.layout.kpiCount;
  const allOpen = isAllExpanded(expanded, K);
  const anyKpiOpen = Array.from({ length: K }, (_, i) => Boolean(expanded.kpi[i])).some(Boolean);
  const allKpiOpen = Array.from({ length: K }, (_, i) => Boolean(expanded.kpi[i])).every(Boolean);
  const colStats = countVisibleDataCols(expanded, K, view.daysInMonth);
  const blockById = new Map(view.layout.blocks.map((b) => [b.id, b]));

  const toggleGroup = (key: Exclude<keyof ResExpandState, "kpi">) => {
    onExpandedChange({ ...expanded, [key]: !expanded[key] });
  };

  const toggleKpi = (idx: number) => {
    onExpandedChange({ ...expanded, kpi: { ...expanded.kpi, [idx]: !expanded.kpi[idx] } });
  };

  const toggleAllKpi = () => {
    const nextVal = !allKpiOpen;
    const kpi: Record<number, boolean> = {};
    for (let i = 0; i < K; i++) kpi[i] = nextVal;
    onExpandedChange({ ...expanded, kpi });
  };

  return (
    <section
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-[var(--pr-border)] bg-card shadow-[var(--pr-shadow)]",
        fullscreen && "fixed inset-2 z-50 rounded-xl shadow-2xl"
      )}
    >
      {/* Block expand/collapse toolbar (Excel outline groups + RES_BLK_* tags) */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--pr-line)] bg-[var(--pr-head)] px-3 py-2">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Блоки:</span>
        {BLOCK_TOGGLES.map((b) => {
          const active = b.id === "kpi_all" ? anyKpiOpen : expanded[b.id];
          const spec = blockById.get(b.tagId);
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => (b.id === "kpi_all" ? toggleAllKpi() : toggleGroup(b.id))}
              title={spec ? `${spec.definedName} (${spec.fromCol}:${spec.toCol})` : b.label}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11.5px] font-medium transition-colors",
                active
                  ? "border-[#2E75B6] bg-[#2E75B6] text-white shadow-xs"
                  : "border-[var(--pr-input)] bg-card text-foreground/80 hover:bg-muted"
              )}
            >
              <span>{b.label}</span>
              {b.id === "kpi_all" ? (
                <span className={cn("rounded px-1 text-[10px] tabular-nums", active ? "bg-white/20" : "bg-muted text-muted-foreground")}>
                  {K}
                </span>
              ) : null}
              {showTags && spec ? (
                <span className={cn("font-mono text-[9.5px]", active ? "text-white/85" : "text-muted-foreground")}>
                  {spec.definedName} ({spec.fromCol}:{spec.toCol})
                </span>
              ) : null}
            </button>
          );
        })}

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="px-1.5 text-[11px] text-muted-foreground tabular-nums" title="Видимые столбцы данных / всего">
            {colStats.visible} / {colStats.total} стлб.
          </span>
          <button
            type="button"
            onClick={() => setShowLetters((v) => !v)}
            title="Показать буквы столбцов Excel (A..CX)"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-medium transition-colors",
              showLetters ? "border-primary/40 bg-primary/10 text-primary" : "border-[var(--pr-input)] bg-card text-foreground/75 hover:bg-muted"
            )}
          >
            <Columns3 className="size-3.5" />
            A–Z
          </button>
          <button
            type="button"
            onClick={() => setShowTags((v) => !v)}
            title="Показать теги блоков Excel Name Manager (RES_BLK_*)"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-medium transition-colors",
              showTags ? "border-primary/40 bg-primary/10 text-primary" : "border-[var(--pr-input)] bg-card text-foreground/75 hover:bg-muted"
            )}
          >
            <Tag className="size-3.5" />
            RES_BLK
          </button>
          <button
            type="button"
            onClick={() => onExpandedChange(buildAllExpanded(K, !allOpen))}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--pr-input)] bg-card px-2.5 text-[11.5px] font-medium text-foreground/85 transition-colors hover:bg-muted"
          >
            {allOpen ? "Свернуть всё" : "Раскрыть всё"}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? "Выйти из полноэкранного режима" : "На весь экран"}
            aria-label={fullscreen ? "Выйти из полноэкранного режима" : "На весь экран"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--pr-input)] bg-card text-foreground/80 transition-colors hover:bg-muted"
          >
            {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* Optional compact Excel Name Manager tag strip */}
      {showTags ? (
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--pr-line)] bg-muted/40 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
          {view.layout.blocks.map((b) => (
            <span key={b.definedName} className="rounded border border-border bg-card px-1.5 py-0.5" title={b.label}>
              <b className="text-foreground">{b.definedName}</b>={b.fromCol}:{b.toCol}
            </span>
          ))}
        </div>
      ) : null}

      {/* Scrollable spreadsheet surface with sticky 3-row header + sticky 3 left columns */}
      <div
        className={cn(
          "relative w-full overflow-auto bg-[#F8FAFC]",
          fullscreen ? "flex-1" : "max-h-[calc(100vh-290px)] min-h-[380px]"
        )}
      >
        <table className="w-max min-w-full border-separate border-spacing-0 font-sans">
          <ResReportGridHead
            view={view}
            grand={filtered.grand}
            isFiltered={filtered.isFiltered}
            expanded={expanded}
            showLetters={showLetters}
            onToggle={toggleGroup}
            onToggleKpi={toggleKpi}
          />
          <ResReportGridBody
            view={view}
            teams={filtered.teams}
            expanded={expanded}
            activeRowKey={activeRowKey}
            onSelectRow={(k) => setActiveRowKey((prev) => (prev === k ? null : k))}
          />
        </table>
      </div>

      {/* Bottom Excel-style sheet tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pr-line)] bg-[#E9EDF2] px-3 py-1 text-[11px] text-slate-600">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center rounded-t-md border border-b-2 border-slate-300 bg-white px-3 py-1 font-bold text-[#0070C0] shadow-xs"
            style={{ borderBottomColor: RES_PALETTE.tabMain }}
          >
            {view.mainSheetName}
          </span>
          <span className="text-[10.5px] text-slate-500">
            Только активные записи • KPI: {K} ({view.layout.lastCol} стлб. в .xlsx)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-slate-500 tabular-nums">
          <span>
            Команд: <b className="text-slate-700">{filtered.teams.length}</b> • Агентов:{" "}
            <b className="text-slate-700">
              {filtered.isFiltered ? `${filtered.matchedAgents} / ${filtered.totalAgents}` : filtered.totalAgents}
            </b>
          </span>
          <span>Обновлено из БД: {fmtDateTime(view.generatedAtIso)}</span>
        </div>
      </div>
    </section>
  );
}
