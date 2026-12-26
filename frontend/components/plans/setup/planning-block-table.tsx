"use client";

import { Fragment, useCallback, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { PlanningEmployee, PlanningKpiGroup, PlanningPlan, PlanningTarget } from "./planning-api";
import type { PlanningColumnConfig, PlanningSvrBlock } from "./planning-blocks";
import { PlanningBlockThead } from "./planning-block-thead";
import {
  CommentCell,
  KpiCell,
  StatusButton,
  metricFields,
  numericValue,
  type MetricField
} from "./planning-cells";
import {
  canEmployeeSetPlan,
  computeMetricColumnWidths,
  getPlanningRoleLabel,
  isPlanningKpiCellEditable,
  planningCodeLabel,
  planningRowClass,
  sumDescendantAgentMetric
} from "./planning-utils";

type Props = {
  block: PlanningSvrBlock;
  blockTitle: string;
  blockSubtitle: string | null;
  kpiGroups: PlanningKpiGroup[];
  allEmployees: PlanningEmployee[];
  kpiTargets: PlanningTarget[];
  plans: PlanningPlan[];
  canWrite: boolean;
  columnConfigs: Record<number, PlanningColumnConfig>;
  onColumnConfigsChange: (next: Record<number, PlanningColumnConfig>) => void;
  onUpdateTarget: (target: PlanningTarget, field: MetricField, value: string) => void;
  onUpdateStatus: (target: PlanningTarget, status: string) => void;
  onUpdateComment: (target: PlanningTarget, comment: string) => void;
  agentKpiIds?: Record<string, number[]>;
  kpiGroupIdsWithAgents?: number[];
};

export function PlanningBlockTable({
  block,
  blockTitle,
  blockSubtitle,
  kpiGroups,
  allEmployees,
  kpiTargets,
  plans,
  canWrite,
  columnConfigs,
  onColumnConfigsChange,
  onUpdateTarget,
  onUpdateStatus,
  onUpdateComment,
  agentKpiIds,
  kpiGroupIdsWithAgents
}: Props) {
  const [openFilter, setOpenFilter] = useState<number | null>(null);
  const [localValues, setLocalValues] = useState<Record<string, string>>({});

  const getConfig = useCallback(
    (groupId: number) => columnConfigs[groupId] ?? { groupId, metrics: ["Сумма"] },
    [columnConfigs]
  );

  const getPlanForGroup = useCallback(
    (groupId: number) => plans.find((plan) => plan.kpi_group_id === groupId),
    [plans]
  );

  const getTarget = useCallback(
    (planId: number, userId: number) =>
      kpiTargets.find((target) => target.plan_id === planId && target.user_id === userId),
    [kpiTargets]
  );

  const updateTargetValue = (target: PlanningTarget, field: MetricField, value: string) => {
    setLocalValues((previous) => ({ ...previous, [`${target.id}:${field}`]: value }));
    onUpdateTarget(target, field, value);
  };

  const toggleMetric = (groupId: number, metric: string) => {
    const current = getConfig(groupId).metrics;
    const updated = current.includes(metric)
      ? current.filter((item) => item !== metric)
      : [...current, metric];
    onColumnConfigsChange({
      ...columnConfigs,
      [groupId]: { groupId, metrics: updated.length > 0 ? updated : ["Сумма"] }
    });
  };

  const agentSubtreeSum = useCallback(
    (planId: number, empId: number, metric: string): number => {
      const field = metricFields[metric];
      if (!field) return 0;
      return sumDescendantAgentMetric(empId, allEmployees, (agentId) => {
        const childTarget = getTarget(planId, agentId);
        const val = childTarget?.[field];
        return typeof val === "number" ? val : numericValue(val);
      });
    },
    [allEmployees, getTarget]
  );

  const metricColWidths = useMemo(
    () =>
      computeMetricColumnWidths({
        groups: kpiGroups.map((g) => ({ id: g.id, metrics: getConfig(g.id).metrics })),
        employees: block.rows.map((r) => r.emp),
        kpiTargets,
        plans,
        localValues
      }),
    [kpiGroups, block.rows, columnConfigs, kpiTargets, plans, localValues, getConfig]
  );

  const primaryGroup = kpiGroups[0];
  const primaryPlan = primaryGroup ? getPlanForGroup(primaryGroup.id) : undefined;
  if (!primaryPlan || kpiGroups.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-4 text-sm text-slate-500">
        <p className="font-medium text-slate-700">{blockTitle}</p>
        <p className="mt-1 text-xs">Нет KPI, привязанных к агентам этого блока.</p>
      </div>
    );
  }

  const rowCount = block.rows.length;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-slate-100 bg-slate-50/90 px-3 py-2">
        <h3 className="text-sm font-semibold text-slate-800">{blockTitle}</h3>
        {blockSubtitle ? (
          <span className="text-[11px] text-slate-500">{blockSubtitle}</span>
        ) : null}
        <span className="ml-auto text-[10px] text-slate-400">
          KPI: {kpiGroups.map((g) => g.name).join(" · ") || "—"}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-max min-w-full border-collapse text-sm">
          <PlanningBlockThead
            kpiGroups={kpiGroups}
            getConfig={getConfig}
            metricColWidths={metricColWidths}
            openFilter={openFilter}
            onOpenFilter={setOpenFilter}
            onToggleMetric={toggleMetric}
          />
          <tbody>
            {block.rows.map(({ emp, depth }, index) => {
              const hasChildren = block.rows.some(
                (r) => r.emp.parent_id === emp.id && r.depth === depth + 1
              );
              const primaryTarget = getTarget(primaryPlan.id, emp.id);
              const rowCanEdit = canWrite && canEmployeeSetPlan(emp);
              const rowBg = planningRowClass(emp.role);
              const isLastRow = index === rowCount - 1;

              return (
                <Fragment key={emp.id}>
                  <tr
                    className={cn(
                      "border-b border-slate-100 transition-colors hover:brightness-[0.98]",
                      rowBg
                    )}
                  >
                    <td className="px-2 py-1.5">
                      <div
                        className="flex items-center gap-1"
                        style={{ paddingLeft: `${depth * 12 + 4}px` }}
                      >
                        <span
                          className={cn(
                            "text-[12px] leading-tight",
                            depth === 0 ? "font-semibold text-slate-800" : "text-slate-700"
                          )}
                        >
                          {emp.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <span className="whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {planningCodeLabel(emp.code)}
                      </span>
                    </td>
                    <td className="px-2 py-1.5">
                      <span className="whitespace-nowrap text-[11px] text-slate-500">
                        {getPlanningRoleLabel(emp)}
                      </span>
                    </td>
                    {kpiGroups.flatMap((group) => {
                      const plan = getPlanForGroup(group.id);
                      const target = plan ? getTarget(plan.id, emp.id) : undefined;
                      const config = getConfig(group.id);
                      const linked = isPlanningKpiCellEditable(
                        emp,
                        group.id,
                        agentKpiIds,
                        kpiGroupIdsWithAgents
                      );
                      return config.metrics.map((metric) => {
                        const field = metricFields[metric];
                        const colKey = `${group.id}:${metric}`;
                        const colW = metricColWidths[colKey] ?? 88;
                        if (!linked) {
                          return (
                            <td
                              key={colKey}
                              className="border-l border-slate-100 px-1 py-1 text-center text-[11px] text-slate-300"
                              style={{ minWidth: colW, width: colW }}
                              title="Агент не привязан к этой KPI-группе"
                            >
                              —
                            </td>
                          );
                        }
                        const override = target
                          ? localValues[`${target.id}:${field}`]
                          : undefined;
                        const raw =
                          override !== undefined
                            ? override
                            : target?.[field];
                        const val =
                          typeof raw === "number" ? String(raw) : String(raw ?? "0");
                        const rollupVal = plan ? agentSubtreeSum(plan.id, emp.id, metric) : 0;
                        const targetNum = numericValue(val);
                        const displayVal =
                          hasChildren && targetNum === 0 ? String(rollupVal) : val;
                        const hasMismatch =
                          hasChildren &&
                          targetNum !== 0 &&
                          Math.abs(targetNum - rollupVal) > 0.001;
                        const isTarget =
                          hasChildren && (targetNum !== 0 || rollupVal !== 0);
                        return (
                          <td
                            key={colKey}
                            className="border-l border-slate-100 px-1 py-1"
                            style={{ minWidth: colW, width: colW }}
                          >
                            <KpiCell
                              value={displayVal}
                              onChange={(value) =>
                                target && updateTargetValue(target, field, value)
                              }
                              disabled={!rowCanEdit || !target}
                              hasMismatch={hasMismatch}
                              isTarget={isTarget}
                            />
                          </td>
                        );
                      });
                    })}
                    <td className="border-l border-slate-200 px-1.5 py-1.5">
                      <CommentCell
                        value={primaryTarget?.comment || ""}
                        onChange={(val) =>
                          primaryTarget && onUpdateComment(primaryTarget, val)
                        }
                        disabled={!rowCanEdit || !primaryTarget}
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      {primaryTarget ? (
                        <StatusButton
                          status={primaryTarget.status || "draft"}
                          onChange={(status) => onUpdateStatus(primaryTarget, status)}
                          disabled={!rowCanEdit}
                          isLastRow={isLastRow}
                        />
                      ) : null}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
