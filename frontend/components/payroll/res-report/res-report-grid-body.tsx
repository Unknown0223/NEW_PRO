"use client";

import { Fragment } from "react";
import {
  RES_PALETTE,
  fmtResDay,
  fmtResInt,
  fmtResMoney,
  fmtResPct,
  isKpiExpanded,
  type FilteredTeamView,
  type ResExpandState,
  type ResReportView
} from "@/lib/payroll/res-report-types";
import { STICKY_A, STICKY_B, STICKY_C } from "./res-report-grid-head";
import { cn } from "@/lib/utils";

const TD = "border-b border-r border-[#BFBFBF] px-1.5 py-[3px] text-[11px] leading-[1.2] tabular-nums whitespace-nowrap";
const TD_SEP = "border-b border-r border-[#808080] px-1 py-[3px] text-[9.5px] font-bold leading-[1.15] text-center";
const SPACER_TD = "w-[7px] min-w-[7px] max-w-[7px] p-0 border-r border-[#CBD5E1]";

const Spacer = () => <td className={SPACER_TD} style={{ backgroundColor: RES_PALETTE.spacer }} aria-hidden="true" />;

export type ResGridBodyProps = {
  view: ResReportView;
  teams: FilteredTeamView[];
  expanded: ResExpandState;
  activeRowKey: string | null;
  onSelectRow: (key: string) => void;
};

export function ResReportGridBody({ view, teams, expanded, activeRowKey, onSelectRow }: ResGridBodyProps) {
  const { layout, daysInMonth, kpiThreshold, kpiCap } = view;
  const K = layout.kpiCount;
  const days = Array.from({ length: daysInMonth }, (_, i) => i);
  const pctHint = `KPI бонус: < ${(kpiThreshold * 100).toFixed(1)}% → 0, макс. ${(kpiCap * 100).toFixed(0)}%`;

  if (teams.length === 0) {
    return (
      <tbody>
        <tr>
          <td colSpan={200} className="bg-card py-14 text-center text-sm text-muted-foreground">
            Нет активных данных по выбранным фильтрам
          </td>
        </tr>
      </tbody>
    );
  }

  return (
    <tbody>
      {teams.map((team) => {
        const svr = team.supervisor;
        const svrKey = `${team.key}:svr`;
        const svrBg = activeRowKey === svrKey ? RES_PALETTE.rowHighlight : RES_PALETTE.svrFill;
        const svrFg = activeRowKey === svrKey ? RES_PALETTE.black : RES_PALETTE.white;

        return (
          <Fragment key={team.key}>
            {/* KPI group separator row (shown before first team and whenever KPI labels change) */}
            {team.showSeparator ? (
              <tr className="h-[24px]" style={{ backgroundColor: RES_PALETTE.sepFill, color: RES_PALETTE.navy }}>
                <td className={cn(TD_SEP, STICKY_A, "z-10")} style={{ backgroundColor: RES_PALETTE.sepFill }} />
                <td className={cn(TD_SEP, STICKY_B, "z-10 text-left px-2 text-[9px] uppercase tracking-wider opacity-75")} style={{ backgroundColor: RES_PALETTE.sepFill }}>
                  {team.region}
                </td>
                <td className={cn(TD_SEP, STICKY_C, "z-10")} style={{ backgroundColor: RES_PALETTE.sepFill }} />
                <Spacer />

                {expanded.attendance ? days.map((d) => <td key={d} className={TD_SEP} />) : null}
                <td className={TD_SEP} />
                <Spacer />
                <td className={TD_SEP} />

                {expanded.grid ? (
                  <>
                    <td className={TD_SEP} />
                    <td className={TD_SEP} />
                    <td className={TD_SEP} />
                    {layout.grid.kpi.map((c, i) => (
                      <td key={c} className={TD_SEP} title={team.kpiLabels[i] || ""}>{team.kpiLabels[i] || ""}</td>
                    ))}
                    <td className={TD_SEP} />
                  </>
                ) : null}
                <td className={TD_SEP} />

                {layout.kpiBlocks.map((kb) => {
                  const open = isKpiExpanded(expanded, kb.idx);
                  const lbl = team.kpiLabels[kb.idx] || "";
                  return (
                    <Fragment key={kb.idx}>
                      <Spacer />
                      <td colSpan={open ? 5 : 1} className={cn(TD_SEP, "px-1.5")} title={lbl}>{lbl}</td>
                    </Fragment>
                  );
                })}

                <Spacer />
                <td colSpan={expanded.total ? 5 : 1} className={TD_SEP}>Общий</td>

                <Spacer />
                <td className={TD_SEP} />
                {expanded.clients ? <td className={TD_SEP} /> : null}

                <Spacer />
                {expanded.payroll ? (
                  <>
                    <td className={TD_SEP}>{team.includePayrollLabelsInSep ? "FX SUM" : ""}</td>
                    <td className={TD_SEP}>{team.includePayrollLabelsInSep ? "DOROJNIY" : ""}</td>
                    <td className={TD_SEP}>{team.includePayrollLabelsInSep ? "НОЛЛАШ" : ""}</td>
                    {layout.kpiBlocks.map((kb) => (
                      <td key={kb.bonusCol} className={TD_SEP}>
                        {team.includePayrollLabelsInSep ? team.kpiLabels[kb.idx] || `KPI_${kb.idx + 1}` : ""}
                      </td>
                    ))}
                    <td className={TD_SEP} />
                    <td className={TD_SEP} />
                  </>
                ) : null}
                <td className={TD_SEP} />
                <td className={TD_SEP} />

                <Spacer />
                <td className={TD_SEP} />
                <td className={TD_SEP} />

                <Spacer />
                <td className={TD_SEP} />
                {expanded.delivery ? <td colSpan={5} className={TD_SEP} /> : null}
              </tr>
            ) : null}

            {/* Agent (ТП) rows */}
            {team.agents.map((ag, ai) => {
              const selected = activeRowKey === ag.key;
              const bg = selected ? RES_PALETTE.rowHighlight : RES_PALETTE.agentFill;
              const alertName = ag.isVacant || ag.isDismissed || /vakant|ишдан бушади/i.test(ag.fullName);

              return (
                <tr
                  key={ag.key}
                  onClick={() => onSelectRow(ag.key)}
                  className="h-[24px] cursor-pointer transition-colors hover:brightness-[0.97]"
                  style={{ backgroundColor: bg, color: RES_PALETTE.black }}
                >
                  <td className={cn(TD, STICKY_A, "z-10 text-center font-mono text-[10.5px]")} style={{ backgroundColor: bg }}>{ag.code}</td>
                  <td
                    className={cn(TD, STICKY_B, "z-10 truncate text-left px-2", alertName && "font-bold")}
                    style={{ backgroundColor: alertName && !selected ? RES_PALETTE.alertBg : bg, color: alertName ? RES_PALETTE.alertFg : RES_PALETTE.black }}
                    title={ag.fullName}
                  >
                    {ag.fullName}
                  </td>
                  <td className={cn(TD, STICKY_C, "z-10 text-center")} style={{ backgroundColor: bg }}>{ag.branch}</td>
                  <Spacer />

                  {expanded.attendance
                    ? days.map((d) => {
                        const v = ag.dailyAttendance[d];
                        const isZero = v === 0;
                        return (
                          <td
                            key={d}
                            className={cn(TD, "px-0.5 text-center text-[10px]")}
                            style={isZero && !selected ? { backgroundColor: RES_PALETTE.alertBg, color: RES_PALETTE.alertFg } : undefined}
                          >
                            {fmtResDay(v)}
                          </td>
                        );
                      })
                    : null}
                  <td className={cn(TD, "text-center")}>{fmtResDay(ag.workedDays) || "0"}</td>
                  <Spacer />

                  <td className={cn(TD, "text-center font-medium")}>ТП</td>

                  {expanded.grid ? (
                    <>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.grid.fix)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.grid.road)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.grid.nollash)}</td>
                      {Array.from({ length: K }, (_, i) => (
                        <td key={i} className={cn(TD, "text-right")}>{fmtResMoney(ag.grid.kpi[i])}</td>
                      ))}
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.grid.totalKpi)}</td>
                    </>
                  ) : null}
                  <td className={cn(TD, "text-right font-bold")}>{fmtResMoney(ag.grid.itog)}</td>

                  {layout.kpiBlocks.map((kb) => {
                    const cell = ag.kpis[kb.idx]!;
                    const open = isKpiExpanded(expanded, kb.idx);
                    return (
                      <Fragment key={kb.idx}>
                        <Spacer />
                        <td className={cn(TD, "text-right")} title={cell.label ? `${cell.label} — план` : undefined}>{fmtResMoney(cell.plan)}</td>
                        {open ? (
                          <>
                            <td className={cn(TD, "text-right")}>{fmtResMoney(cell.ord)}</td>
                            <td className={cn(TD, "text-right")}>{fmtResMoney(cell.ret)}</td>
                            <td className={cn(TD, "text-right")}>{fmtResMoney(cell.fact)}</td>
                            <td className={cn(TD, "text-center font-bold")}>{fmtResPct(cell.pct)}</td>
                          </>
                        ) : null}
                      </Fragment>
                    );
                  })}

                  <Spacer />
                  <td className={cn(TD, "text-right")}>{fmtResMoney(ag.total.plan)}</td>
                  {expanded.total ? (
                    <>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.total.ord)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.total.ret)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.total.fact)}</td>
                      <td className={cn(TD, "text-center font-bold")}>{fmtResPct(ag.total.pct)}</td>
                    </>
                  ) : null}

                  <Spacer />
                  <td className={cn(TD, "text-center")}>{fmtResInt(ag.okb)}</td>
                  {expanded.clients ? <td className={cn(TD, "text-center")}>{fmtResInt(ag.akb)}</td> : null}

                  <Spacer />
                  {expanded.payroll ? (
                    <>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.payroll.fix)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.payroll.road)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.payroll.nollash)}</td>
                      {Array.from({ length: K }, (_, i) => (
                        <td key={i} className={cn(TD, "text-right")} title={pctHint}>{fmtResMoney(ag.payroll.kpi[i])}</td>
                      ))}
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.payroll.obshiy)}</td>
                      <td className={cn(TD, "text-right")}>{fmtResMoney(ag.payroll.dopBonus)}</td>
                    </>
                  ) : null}
                  <td className={cn(TD, "text-right")}>{fmtResMoney(ag.payroll.uchrBonus)}</td>
                  <td className={cn(TD, "text-right font-bold")}>{fmtResMoney(ag.payroll.oylik)}</td>

                  <Spacer />
                  <td className={cn(TD, "text-right")}>{fmtResMoney(ag.kirim)}</td>
                  {ai === 0 ? (
                    <td
                      rowSpan={team.agents.length}
                      className={cn(TD, "text-center font-semibold align-middle")}
                      style={{ backgroundColor: RES_PALETTE.agentFill }}
                      title={
                        team.partialMatch
                          ? "Расход всей команды (ТП + СВР + Доставка)"
                          : "SUM(OYLIK ТП..СВР) + DOSTAVKA"
                      }
                    >
                      {fmtResMoney(team.teamRasxod)}
                    </td>
                  ) : null}

                  <Spacer />
                  <td className={cn(TD, "text-right")}>{ag.delivery ? fmtResMoney(ag.delivery.total) : ""}</td>
                  {expanded.delivery ? (
                    <>
                      <td className={cn(TD, "text-center")}>{ag.delivery ? fmtResDay(ag.delivery.workedDays) : ""}</td>
                      <td className={cn(TD, "max-w-[190px] truncate text-left px-2")} title={ag.delivery?.name}>{ag.delivery?.name ?? ""}</td>
                      <td className={cn(TD, "text-right")}>{ag.delivery ? fmtResMoney(ag.delivery.fix) : ""}</td>
                      <td className={cn(TD, "text-right")}>{ag.delivery ? fmtResMoney(ag.delivery.road) : ""}</td>
                      <td className={cn(TD, "text-right")}>{ag.delivery ? fmtResMoney(ag.delivery.plan) : ""}</td>
                    </>
                  ) : null}
                </tr>
              );
            })}

            {/* Supervisor (СВР) subtotal row */}
            <tr
              onClick={() => onSelectRow(svrKey)}
              className="h-[26px] cursor-pointer font-bold"
              style={{ backgroundColor: svrBg, color: svrFg }}
              title={team.partialMatch ? "Итог СВР показан по полной команде (активен поиск по агентам)" : undefined}
            >
              <td className={cn(TD, STICKY_A, "z-10 text-center font-mono text-[10.5px]")} style={{ backgroundColor: svrBg }}>{svr.code}</td>
              <td className={cn(TD, STICKY_B, "z-10 truncate text-left px-2")} style={{ backgroundColor: svrBg }} title={svr.fullName}>
                {svr.fullName}
                {team.partialMatch ? <span className="ml-1.5 rounded bg-black/20 px-1 text-[9px] font-normal">вся команда</span> : null}
              </td>
              <td className={cn(TD, STICKY_C, "z-10 text-center")} style={{ backgroundColor: svrBg }}>{svr.branch}</td>
              <Spacer />

              {expanded.attendance
                ? days.map((d) => {
                    const v = svr.dailyAttendance[d];
                    const isZero = v === 0;
                    return (
                      <td
                        key={d}
                        className={cn(TD, "px-0.5 text-center text-[10px]")}
                        style={isZero && activeRowKey !== svrKey ? { backgroundColor: RES_PALETTE.alertBg, color: RES_PALETTE.alertFg } : undefined}
                      >
                        {fmtResDay(v)}
                      </td>
                    );
                  })
                : null}
              <td className={cn(TD, "text-center")}>{fmtResDay(svr.workedDays) || "0"}</td>
              <Spacer />

              <td className={cn(TD, "text-center")}>СВР</td>

              {expanded.grid ? (
                <>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.grid.fix)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.grid.road)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.grid.nollash)}</td>
                  {Array.from({ length: K }, (_, i) => (
                    <td key={i} className={cn(TD, "text-right")}>{fmtResMoney(svr.grid.kpi[i])}</td>
                  ))}
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.grid.totalKpi)}</td>
                </>
              ) : null}
              <td className={cn(TD, "text-right")}>{fmtResMoney(svr.grid.itog)}</td>

              {layout.kpiBlocks.map((kb) => {
                const cell = svr.kpis[kb.idx]!;
                const open = isKpiExpanded(expanded, kb.idx);
                return (
                  <Fragment key={kb.idx}>
                    <Spacer />
                    <td className={cn(TD, "text-right")}>{fmtResMoney(cell.plan)}</td>
                    {open ? (
                      <>
                        <td className={cn(TD, "text-right")}>{fmtResMoney(cell.ord)}</td>
                        <td className={cn(TD, "text-right")}>{fmtResMoney(cell.ret)}</td>
                        <td className={cn(TD, "text-right")}>{fmtResMoney(cell.fact)}</td>
                        <td className={cn(TD, "text-center")}>{fmtResPct(cell.pct)}</td>
                      </>
                    ) : null}
                  </Fragment>
                );
              })}

              <Spacer />
              <td className={cn(TD, "text-right")}>{fmtResMoney(svr.total.plan)}</td>
              {expanded.total ? (
                <>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.total.ord)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.total.ret)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.total.fact)}</td>
                  <td className={cn(TD, "text-center")}>{fmtResPct(svr.total.pct)}</td>
                </>
              ) : null}

              <Spacer />
              <td className={cn(TD, "text-center")}>{fmtResInt(svr.okb)}</td>
              {expanded.clients ? <td className={cn(TD, "text-center")}>{fmtResInt(svr.akb)}</td> : null}

              <Spacer />
              {expanded.payroll ? (
                <>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.fix)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.road)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.nollash)}</td>
                  {Array.from({ length: K }, (_, i) => (
                    <td key={i} className={cn(TD, "text-right")} title={pctHint}>{fmtResMoney(svr.payroll.kpi[i])}</td>
                  ))}
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.obshiy)}</td>
                  <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.dopBonus)}</td>
                </>
              ) : null}
              <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.uchrBonus)}</td>
              <td className={cn(TD, "text-right")}>{fmtResMoney(svr.payroll.oylik)}</td>

              <Spacer />
              <td className={cn(TD, "text-right")}>{fmtResMoney(svr.kirim)}</td>
              <td className={cn(TD, "text-center")} title="RASXOD / KIRIM команды">{fmtResPct(svr.rasxodPct)}</td>

              <Spacer />
              <td className={cn(TD, "text-right")}>{fmtResMoney(svr.deliveryTotal)}</td>
              {expanded.delivery ? <td colSpan={5} className={TD} /> : null}
            </tr>
          </Fragment>
        );
      })}
    </tbody>
  );
}
