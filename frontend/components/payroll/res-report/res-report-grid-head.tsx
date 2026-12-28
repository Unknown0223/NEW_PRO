"use client";

import { Fragment } from "react";
import { Minus, Plus } from "lucide-react";
import {
  RES_PALETTE,
  excelColLetter,
  fmtResInt,
  fmtResMoney,
  fmtResPct,
  isKpiExpanded,
  type ResExpandState,
  type ResGrandTotalsView,
  type ResReportView
} from "@/lib/payroll/res-report-types";
import { cn } from "@/lib/utils";

/** Shared sticky column widths (`A:C`). Keep synchronized with `res-report-grid-body.tsx`. */
export const RES_COL_W = { a: 108, b: 215, c: 104 } as const;
export const STICKY_A = "sticky left-0 w-[108px] min-w-[108px] max-w-[108px]";
export const STICKY_B = "sticky left-[108px] w-[215px] min-w-[215px] max-w-[215px]";
export const STICKY_C = "sticky left-[323px] w-[104px] min-w-[104px] max-w-[104px] shadow-[2px_0_4px_-2px_rgba(15,23,42,0.32)]";

const CELL_B = "border-b border-r border-[#64748B]";
const R1_TOP = "sticky top-0 z-20 h-[30px]";
const R2_TOP = "sticky top-[30px] z-20 h-[28px]";
const R3_TOP = "sticky top-[58px] z-20 h-[40px]";
const SPACER_W = "w-[7px] min-w-[7px] max-w-[7px] p-0";
const NUM_W = "min-w-[86px] whitespace-nowrap px-1.5 text-right tabular-nums";
const PLAN_W = "min-w-[100px] whitespace-nowrap px-1.5 text-right tabular-nums";
const PCT_W = "min-w-[56px] whitespace-nowrap px-1 text-center tabular-nums";

function ExpandBtn({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={open ? `Свернуть блок «${label}»` : `Раскрыть блок «${label}»`}
      aria-label={open ? `Свернуть ${label}` : `Раскрыть ${label}`}
      aria-expanded={open}
      className="ml-1 inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-[3px] border border-white/55 bg-black/15 text-white transition hover:bg-white/25"
    >
      {open ? <Minus className="size-2.5 stroke-[2.5]" /> : <Plus className="size-2.5 stroke-[2.5]" />}
    </button>
  );
}

function ColTitle({ text, col, showLetters }: { text: string; col: string; showLetters: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center leading-[1.12]">
      {showLetters ? <span className="mb-0.5 font-mono text-[9px] font-normal tracking-tight text-white/65">{col}</span> : null}
      <span>{text}</span>
    </div>
  );
}

function Spacer({ top, z = "z-20" }: { top: string; z?: string }) {
  return (
    <th
      className={cn(top, z, SPACER_W, "border-r border-[#CBD5E1]")}
      style={{ backgroundColor: RES_PALETTE.spacer }}
      aria-hidden="true"
    />
  );
}

export type ResGridHeadProps = {
  view: ResReportView;
  grand: ResGrandTotalsView;
  isFiltered: boolean;
  expanded: ResExpandState;
  showLetters: boolean;
  onToggle: (key: Exclude<keyof ResExpandState, "kpi">) => void;
  onToggleKpi: (idx: number) => void;
};

export function ResReportGridHead({
  view,
  grand,
  isFiltered,
  expanded,
  showLetters,
  onToggle,
  onToggleKpi
}: ResGridHeadProps) {
  const { layout, daysInMonth, firstKpiLabels } = view;
  const K = layout.kpiCount;
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const navy = { backgroundColor: RES_PALETTE.navy };
  const navyGold = { backgroundColor: RES_PALETTE.navy, color: RES_PALETTE.gold };
  const blue = { backgroundColor: RES_PALETTE.groupBlue, color: RES_PALETTE.white };
  const purple = { backgroundColor: RES_PALETTE.purple, color: RES_PALETTE.white };
  const navyWhite = { backgroundColor: RES_PALETTE.navy, color: RES_PALETTE.white };
  return (
    <thead className="select-none text-[10.5px] font-bold">
      {/* Row 1: RESPUBLIKA grand totals (navy bg, gold text) */}
      <tr>
        <th className={cn(R1_TOP, STICKY_A, "z-30", CELL_B, "px-1.5 text-center tabular-nums")} style={navyGold} title="План рабочих дней в месяце (A1)">
          {fmtResInt(view.planWorkDays)}
        </th>
        <th className={cn(R1_TOP, STICKY_B, "z-30", CELL_B, "px-1.5 text-center tabular-nums")} style={navyGold} title="Прошло рабочих дней (B1)">
          {fmtResInt(view.elapsedWorkDays)}
        </th>
        <th className={cn(R1_TOP, STICKY_C, "z-30", CELL_B, "px-1.5 text-center tracking-wide")} style={navyGold} title="C1">
          {isFiltered ? "ФИЛЬТР" : "RESPUBLIKA"}
        </th>
        <Spacer top={R1_TOP} />

        {/* Attendance */}
        {expanded.attendance ? days.map((d) => <th key={d} className={cn(R1_TOP, CELL_B)} style={navy} />) : null}
        <th className={cn(R1_TOP, CELL_B)} style={navy} />
        <Spacer top={R1_TOP} />

        {/* Role */}
        <th className={cn(R1_TOP, CELL_B)} style={navy} />

        {/* Salary grid */}
        {expanded.grid ? (
          <>
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            {layout.grid.kpi.map((c) => <th key={c} className={cn(R1_TOP, CELL_B)} style={navy} />)}
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
          </>
        ) : null}
        <th className={cn(R1_TOP, CELL_B)} style={navy} />

        {/* KPI 1..K */}
        {layout.kpiBlocks.map((kb) => {
          const g = grand.kpis[kb.idx]!;
          const open = isKpiExpanded(expanded, kb.idx);
          return (
            <Fragment key={kb.idx}>
              <Spacer top={R1_TOP} />
              <th className={cn(R1_TOP, CELL_B, PLAN_W)} style={navyGold} title={`${kb.plan}1: ${g.plan}`}>{fmtResMoney(g.plan)}</th>
              {open ? (
                <>
                  <th className={cn(R1_TOP, CELL_B, NUM_W)} style={navyGold}>{fmtResMoney(g.ord)}</th>
                  <th className={cn(R1_TOP, CELL_B, NUM_W)} style={navyGold}>{fmtResMoney(g.ret)}</th>
                  <th className={cn(R1_TOP, CELL_B, NUM_W)} style={navyGold}>{fmtResMoney(g.fact)}</th>
                  <th className={cn(R1_TOP, CELL_B, PCT_W)} style={navyGold}>{fmtResPct(g.pct)}</th>
                </>
              ) : null}
            </Fragment>
          );
        })}

        {/* Total KPI */}
        <Spacer top={R1_TOP} />
        <th className={cn(R1_TOP, CELL_B, PLAN_W)} style={navyGold} title={`${layout.total.plan}1`}>{fmtResMoney(grand.total.plan)}</th>
        {expanded.total ? (
          <>
            <th className={cn(R1_TOP, CELL_B, NUM_W)} style={navyGold}>{fmtResMoney(grand.total.ord)}</th>
            <th className={cn(R1_TOP, CELL_B, NUM_W)} style={navyGold}>{fmtResMoney(grand.total.ret)}</th>
            <th className={cn(R1_TOP, CELL_B, NUM_W)} style={navyGold}>{fmtResMoney(grand.total.fact)}</th>
            <th className={cn(R1_TOP, CELL_B, PCT_W)} style={navyGold}>{fmtResPct(grand.total.pct)}</th>
          </>
        ) : null}

        {/* Clients OKB / AKB */}
        <Spacer top={R1_TOP} />
        <th className={cn(R1_TOP, CELL_B, "px-1.5 text-center tabular-nums")} style={navyGold}>{fmtResInt(grand.okb)}</th>
        {expanded.clients ? (
          <th className={cn(R1_TOP, CELL_B, "px-1.5 text-center tabular-nums")} style={navyGold}>{fmtResInt(grand.akb)}</th>
        ) : null}

        {/* Payroll */}
        <Spacer top={R1_TOP} />
        {expanded.payroll ? (
          <>
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            {layout.payroll.kpi.map((c) => <th key={c} className={cn(R1_TOP, CELL_B)} style={navy} />)}
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
          </>
        ) : null}
        <th className={cn(R1_TOP, CELL_B)} style={navy} />
        <th className={cn(R1_TOP, CELL_B, PLAN_W)} style={navyGold} title={`${layout.payroll.oylik}1: ${grand.payroll}`}>
          {fmtResMoney(grand.payroll)}
        </th>

        {/* Kirim / Rasxod */}
        <Spacer top={R1_TOP} />
        <th className={cn(R1_TOP, CELL_B, PLAN_W)} style={navyGold} title={`${layout.cash.kirim}1`}>{fmtResMoney(grand.kirim)}</th>
        <th className={cn(R1_TOP, CELL_B, PLAN_W)} style={navyGold} title={`${layout.cash.rasxod}1 = OYLIK + DOSTAVKA`}>
          {fmtResMoney(grand.rasxod)}
        </th>

        {/* Delivery */}
        <Spacer top={R1_TOP} />
        <th className={cn(R1_TOP, CELL_B, PLAN_W)} style={navyGold} title={`${layout.delivery.total}1`}>{fmtResMoney(grand.delivery)}</th>
        {expanded.delivery ? (
          <>
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
            <th className={cn(R1_TOP, CELL_B)} style={navy} />
          </>
        ) : null}
      </tr>

      {/* Row 2: Block group headers with outline +/- buttons */}
      <tr>
        <th className={cn(R2_TOP, STICKY_A, "z-30", CELL_B, "px-1 text-center")} style={blue}>XODIM</th>
        <th className={cn(R2_TOP, STICKY_B, "z-30", CELL_B)} style={blue} />
        <th className={cn(R2_TOP, STICKY_C, "z-30", CELL_B)} style={blue} />
        <Spacer top={R2_TOP} />

        <th colSpan={1 + (expanded.attendance ? daysInMonth : 0)} className={cn(R2_TOP, CELL_B, "px-1 text-center whitespace-nowrap")} style={blue}>
          <span className="inline-flex items-center">
            TABEL
            <ExpandBtn open={expanded.attendance} onClick={() => onToggle("attendance")} label="TABEL" />
          </span>
        </th>
        <Spacer top={R2_TOP} />

        <th className={cn(R2_TOP, CELL_B)} style={blue} />

        <th colSpan={1 + (expanded.grid ? 4 + K : 0)} className={cn(R2_TOP, CELL_B, "px-1 text-center whitespace-nowrap")} style={blue}>
          <span className="inline-flex items-center">
            OKLAD
            <ExpandBtn open={expanded.grid} onClick={() => onToggle("grid")} label="OKLAD" />
          </span>
        </th>

        {layout.kpiBlocks.map((kb) => {
          const open = isKpiExpanded(expanded, kb.idx);
          const lbl = firstKpiLabels[kb.idx] || `KPI_${kb.idx + 1}`;
          return (
            <Fragment key={kb.idx}>
              <Spacer top={R2_TOP} />
              <th colSpan={open ? 5 : 1} className={cn(R2_TOP, CELL_B, "px-1.5 text-center")} style={blue} title={lbl}>
                <span className="inline-flex max-w-[160px] items-center justify-center">
                  <span className="truncate">{lbl}</span>
                  <ExpandBtn open={open} onClick={() => onToggleKpi(kb.idx)} label={lbl} />
                </span>
              </th>
            </Fragment>
          );
        })}

        <Spacer top={R2_TOP} />
        <th colSpan={expanded.total ? 5 : 1} className={cn(R2_TOP, CELL_B, "px-1 text-center whitespace-nowrap")} style={blue}>
          <span className="inline-flex items-center">
            TOTAL%
            <ExpandBtn open={expanded.total} onClick={() => onToggle("total")} label="TOTAL%" />
          </span>
        </th>

        <Spacer top={R2_TOP} />
        <th colSpan={expanded.clients ? 2 : 1} className={cn(R2_TOP, CELL_B, "px-1 text-center whitespace-nowrap")} style={blue}>
          <span className="inline-flex items-center">
            OKB
            <ExpandBtn open={expanded.clients} onClick={() => onToggle("clients")} label="OKB / AKB" />
          </span>
        </th>

        <Spacer top={R2_TOP} />
        <th colSpan={2 + (expanded.payroll ? 5 + K : 0)} className={cn(R2_TOP, CELL_B, "px-1.5 text-center whitespace-nowrap")} style={purple}>
          <span className="inline-flex items-center">
            JAMI OYLIGI
            <ExpandBtn open={expanded.payroll} onClick={() => onToggle("payroll")} label="JAMI OYLIGI" />
          </span>
        </th>

        <Spacer top={R2_TOP} />
        <th className={cn(R2_TOP, CELL_B, "px-1 text-center whitespace-nowrap text-[9.5px]")} style={blue}>UMUMIY KIRIMI</th>
        <th
          className={cn(R2_TOP, CELL_B, "px-1 text-center tabular-nums")}
          style={{ backgroundColor: RES_PALETTE.groupBlue, color: RES_PALETTE.gold }}
          title={`${layout.cash.rasxod}2 = RASXOD / KIRIM`}
        >
          {fmtResPct(grand.rasxodPct)}
        </th>

        <Spacer top={R2_TOP} />
        <th colSpan={expanded.delivery ? 6 : 1} className={cn(R2_TOP, CELL_B, "px-1 text-center whitespace-nowrap")} style={blue}>
          <span className="inline-flex items-center">
            DOSTAVKA
            <ExpandBtn open={expanded.delivery} onClick={() => onToggle("delivery")} label="DOSTAVKA" />
          </span>
        </th>
      </tr>

      {/* Row 3: Column headers */}
      <tr className="text-[9.5px]">
        <th className={cn(R3_TOP, STICKY_A, "z-30", CELL_B, "px-1")} style={navyWhite}><ColTitle text="SMART CODE NEW" col="A" showLetters={showLetters} /></th>
        <th className={cn(R3_TOP, STICKY_B, "z-30", CELL_B, "px-1")} style={navyWhite}><ColTitle text="F.I.SH" col="B" showLetters={showLetters} /></th>
        <th className={cn(R3_TOP, STICKY_C, "z-30", CELL_B, "px-1")} style={navyWhite}><ColTitle text="HUDUDI" col="C" showLetters={showLetters} /></th>
        <Spacer top={R3_TOP} />

        {expanded.attendance
          ? days.map((d) => (
              <th key={d} className={cn(R3_TOP, CELL_B, "w-[28px] min-w-[28px] px-0.5 text-center")} style={navyWhite}>
                <ColTitle text={String(d)} col={excelColLetter(4 + d)} showLetters={showLetters} />
              </th>
            ))
          : null}
        <th className={cn(R3_TOP, CELL_B, "w-[54px] min-w-[54px] px-1")} style={navyWhite}><ColTitle text="Ish kuni" col="AJ" showLetters={showLetters} /></th>
        <Spacer top={R3_TOP} />

        <th className={cn(R3_TOP, CELL_B, "w-[40px] min-w-[40px] px-1")} style={navyWhite}><ColTitle text="№" col="AL" showLetters={showLetters} /></th>

        {expanded.grid ? (
          <>
            <th className={cn(R3_TOP, CELL_B, "min-w-[82px] px-1")} style={navyWhite}><ColTitle text="FIXSA" col={layout.grid.fix} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[82px] px-1")} style={navyWhite}><ColTitle text="DOROJNIY" col={layout.grid.road} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[82px] px-1")} style={navyWhite}><ColTitle text="НОЛЛАШ" col={layout.grid.nollash} showLetters={showLetters} /></th>
            {layout.grid.kpi.map((c, i) => (
              <th key={c} className={cn(R3_TOP, CELL_B, "min-w-[88px] px-1")} style={navyWhite}><ColTitle text={`KPI_${i + 1}`} col={c} showLetters={showLetters} /></th>
            ))}
            <th className={cn(R3_TOP, CELL_B, "min-w-[82px] px-1")} style={navyWhite}><ColTitle text="TOTAL%" col={layout.grid.total} showLetters={showLetters} /></th>
          </>
        ) : null}
        <th className={cn(R3_TOP, CELL_B, "min-w-[92px] px-1")} style={navyWhite}><ColTitle text="ITOG" col={layout.grid.itog} showLetters={showLetters} /></th>

        {layout.kpiBlocks.map((kb) => {
          const open = isKpiExpanded(expanded, kb.idx);
          return (
            <Fragment key={kb.idx}>
              <Spacer top={R3_TOP} />
              <th className={cn(R3_TOP, CELL_B, "min-w-[100px] px-1")} style={navyWhite}><ColTitle text="PLAN" col={kb.plan} showLetters={showLetters} /></th>
              {open ? (
                <>
                  <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="Заказ" col={kb.ord} showLetters={showLetters} /></th>
                  <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="Возврат с полки" col={kb.ret} showLetters={showLetters} /></th>
                  <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="FACT" col={kb.fact} showLetters={showLetters} /></th>
                  <th className={cn(R3_TOP, CELL_B, "min-w-[56px] px-1")} style={navyWhite}><ColTitle text="FACT %" col={kb.pct} showLetters={showLetters} /></th>
                </>
              ) : null}
            </Fragment>
          );
        })}

        <Spacer top={R3_TOP} />
        <th className={cn(R3_TOP, CELL_B, "min-w-[100px] px-1")} style={navyWhite}><ColTitle text="PLAN" col={layout.total.plan} showLetters={showLetters} /></th>
        {expanded.total ? (
          <>
            <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="Заказ" col={layout.total.ord} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="Возврат с полки" col={layout.total.ret} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="FACT" col={layout.total.fact} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[56px] px-1")} style={navyWhite}><ColTitle text="FACT %" col={layout.total.pct} showLetters={showLetters} /></th>
          </>
        ) : null}

        <Spacer top={R3_TOP} />
        <th className={cn(R3_TOP, CELL_B, "min-w-[58px] px-1")} style={navyWhite}><ColTitle text="OKB" col={layout.clients.okb} showLetters={showLetters} /></th>
        {expanded.clients ? (
          <th className={cn(R3_TOP, CELL_B, "min-w-[52px] px-1")} style={navyWhite}><ColTitle text="AKB" col={layout.clients.akb} showLetters={showLetters} /></th>
        ) : null}

        <Spacer top={R3_TOP} />
        {expanded.payroll ? (
          <>
            <th className={cn(R3_TOP, CELL_B, "min-w-[84px] px-1")} style={purple}><ColTitle text="FX SUM" col={layout.payroll.fix} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[84px] px-1")} style={purple}><ColTitle text="DOROJNIY" col={layout.payroll.road} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[80px] px-1")} style={purple}><ColTitle text="НОЛЛАШ" col={layout.payroll.nollash} showLetters={showLetters} /></th>
            {layout.kpiBlocks.map((kb) => (
              <th key={kb.bonusCol} className={cn(R3_TOP, CELL_B, "min-w-[88px] px-1")} style={purple}>
                <ColTitle text={firstKpiLabels[kb.idx] || `KPI_${kb.idx + 1}`} col={kb.bonusCol} showLetters={showLetters} />
              </th>
            ))}
            <th className={cn(R3_TOP, CELL_B, "min-w-[80px] px-1")} style={purple}><ColTitle text="Общий" col={layout.payroll.obshiy} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[82px] px-1")} style={purple}><ColTitle text="Dop bonus" col={layout.payroll.dop} showLetters={showLetters} /></th>
          </>
        ) : null}
        <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={purple}><ColTitle text="Uchr bonus" col={layout.payroll.uchr} showLetters={showLetters} /></th>
        <th className={cn(R3_TOP, CELL_B, "min-w-[100px] px-1")} style={purple}><ColTitle text="OYLIK" col={layout.payroll.oylik} showLetters={showLetters} /></th>

        <Spacer top={R3_TOP} />
        <th className={cn(R3_TOP, CELL_B, "min-w-[100px] px-1")} style={navyWhite}><ColTitle text="KIRIM" col={layout.cash.kirim} showLetters={showLetters} /></th>
        <th className={cn(R3_TOP, CELL_B, "min-w-[100px] px-1")} style={navyWhite}><ColTitle text="RASXOD" col={layout.cash.rasxod} showLetters={showLetters} /></th>

        <Spacer top={R3_TOP} />
        <th className={cn(R3_TOP, CELL_B, "min-w-[104px] px-1")} style={navyWhite}><ColTitle text="BELGILANGAN JAMI OYLIK" col={layout.delivery.total} showLetters={showLetters} /></th>
        {expanded.delivery ? (
          <>
            <th className={cn(R3_TOP, CELL_B, "min-w-[58px] px-1")} style={navyWhite}><ColTitle text="ISH KUNI" col={layout.delivery.days} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[180px] px-1")} style={navyWhite}><ColTitle text="F.I.SH" col={layout.delivery.name} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="FX SUM" col={layout.delivery.fix} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="DOROJNIY" col={layout.delivery.road} showLetters={showLetters} /></th>
            <th className={cn(R3_TOP, CELL_B, "min-w-[86px] px-1")} style={navyWhite}><ColTitle text="PLAN" col={layout.delivery.plan} showLetters={showLetters} /></th>
          </>
        ) : null}
      </tr>
    </thead>
  );
}
