"use client";

import { SlidersHorizontal } from "lucide-react";
import type { PlanningKpiGroup } from "./planning-api";
import type { PlanningColumnConfig } from "./planning-blocks";
import { metricOptions } from "./planning-cells";

type Props = {
  kpiGroups: PlanningKpiGroup[];
  getConfig: (groupId: number) => PlanningColumnConfig;
  metricColWidths: Record<string, number>;
  openFilter: number | null;
  onOpenFilter: (groupId: number | null) => void;
  onToggleMetric: (groupId: number, metric: string) => void;
};

export function PlanningBlockThead({
  kpiGroups,
  getConfig,
  metricColWidths,
  openFilter,
  onOpenFilter,
  onToggleMetric
}: Props) {
  return (
    <thead>
      <tr className="border-b border-slate-100 bg-slate-50/80">
        <th
          rowSpan={2}
          className="min-w-[180px] px-2 py-2 text-left text-xs font-medium text-slate-500"
        >
          Ф.И.О
        </th>
        <th
          rowSpan={2}
          className="min-w-[88px] px-2 py-2 text-left text-xs font-medium text-slate-500"
        >
          Код
        </th>
        <th
          rowSpan={2}
          className="min-w-[120px] px-2 py-2 text-left text-xs font-medium text-slate-500"
        >
          Роль
        </th>
        {kpiGroups.map((group) => {
          const config = getConfig(group.id);
          const isOpen = openFilter === group.id;
          const groupWidth = config.metrics.reduce(
            (sum, m) => sum + (metricColWidths[`${group.id}:${m}`] ?? 88),
            0
          );
          return (
            <th
              key={group.id}
              className="border-l border-slate-200 px-1 py-1.5 text-center align-bottom"
              colSpan={config.metrics.length}
              style={{ minWidth: groupWidth }}
            >
              <div className="flex items-center justify-center gap-1">
                <span className="whitespace-nowrap text-xs font-semibold text-slate-700">
                  {group.name}
                </span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => onOpenFilter(isOpen ? null : group.id)}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-slate-200"
                    title="Метрики"
                  >
                    <SlidersHorizontal className="h-3 w-3 text-slate-500" />
                  </button>
                  {isOpen ? (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => onOpenFilter(null)}
                        aria-hidden
                      />
                      <div className="absolute right-0 top-7 z-50 w-44 rounded-lg border border-slate-200 bg-white py-2 shadow-xl">
                        <div className="space-y-1 p-2">
                          {metricOptions.map((metric) => (
                            <label
                              key={metric}
                              className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-slate-50"
                            >
                              <input
                                type="checkbox"
                                checked={config.metrics.includes(metric)}
                                onChange={() => onToggleMetric(group.id, metric)}
                                className="h-3.5 w-3.5 rounded border-slate-300 accent-[var(--salec-color-action-primary)]"
                              />
                              <span className="text-xs text-slate-700">{metric}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </th>
          );
        })}
        <th
          rowSpan={2}
          className="min-w-[96px] border-l border-slate-200 px-2 py-2 text-left text-xs font-medium text-slate-500"
        >
          Комментарий
        </th>
        <th
          rowSpan={2}
          className="min-w-[118px] px-2 py-2 text-left text-xs font-medium text-slate-500"
        >
          Статус
        </th>
      </tr>
      <tr className="border-b border-slate-200 bg-slate-50/50">
        {kpiGroups.flatMap((group) => {
          const config = getConfig(group.id);
          return config.metrics.map((metric) => {
            const colKey = `${group.id}:${metric}`;
            const colW = metricColWidths[colKey] ?? 88;
            return (
              <th
                key={colKey}
                className="border-l border-slate-200 px-1 py-1 text-center"
                style={{ minWidth: colW, width: colW }}
              >
                <span className="inline-block whitespace-nowrap rounded border border-[color-mix(in_srgb,var(--salec-color-status-success)_35%,white)] bg-[var(--salec-color-soft-success)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--salec-color-status-success)]">
                  {metric}
                </span>
              </th>
            );
          });
        })}
      </tr>
    </thead>
  );
}
