import { Fragment, useEffect, useMemo, useState } from "react";
import {
  OUTCOME_METHODS,
  type OutcomeReport,
  type Period
} from "@salec/plans-proposal";
import { BarChart3, ChevronRight, Info, RotateCcw } from "lucide-react";
import { fmt, periodLabelRu } from "@taklifiy/lib/format";
import {
  METHOD_SHORT,
  buildOutcomeGroups,
  buildOutcomeRows,
  type OutcomeAgentGroup,
  type OutcomeEmployeeMeta
} from "@taklifiy/lib/outcome-rows";
import { OutcomeCompactCell, OutcomeDetailCells, VerdictBadge } from "./outcome-cells";
import { Badge, Button, EmptyState, Select, cx } from "./ui";

const DETAIL_COLUMNS = [
  "ФАКТИЧЕСКИЙ ФАКТ",
  ...OUTCOME_METHODS.map((m) => METHOD_SHORT[m.id].toUpperCase()),
  "БЛИЖАЙШИЙ МЕТОД"
] as const;
const DETAIL_WIDTHS = [120, 125, 125, 115, 115, 125, 135];
const LABEL_WIDTH = 220;
const COMPACT_WIDTH = 190;
const TOTAL_WIDTH = 140;

const STICKY_LEFT =
  "sticky left-0 z-20 border-r border-[#e5ebe7] bg-[#f8faf9] shadow-[1px_0_0_#e5ebe7]";
const STICKY_LEFT_BODY =
  "sticky left-0 z-20 border-r border-[#e5ebe7] bg-white shadow-[1px_0_0_#e5ebe7]";
const STICKY_RIGHT =
  "sticky right-0 z-20 border-l border-[#e5ebe7] bg-[#f8faf9] shadow-[-1px_0_0_#e5ebe7]";
const STICKY_RIGHT_BODY =
  "sticky right-0 z-20 border-l border-[#e5ebe7] bg-white shadow-[-1px_0_0_#e5ebe7]";

type GroupTotals = {
  byKpi: Map<number, bigint>;
  total: bigint;
  justified: number;
  count: number;
};

const fmtBig = (value: bigint) => fmt(value.toString());

/** KPI ustunlari tepada, ierarxiya bloklari yopiq holda fakt jami, ochilganda usul tafsiloti. */
export function OutcomeMatrix({
  report,
  metaByKey,
  kpiIds,
  kpiNames = [],
  source,
  target,
  tolerance
}: {
  report: OutcomeReport;
  metaByKey: Map<string, OutcomeEmployeeMeta>;
  kpiIds: number[];
  kpiNames?: Array<{ id: number; name: string }>;
  source: Period;
  target: Period;
  tolerance: number;
}) {
  const [query, setQuery] = useState("");
  const [kpiFilter, setKpiFilter] = useState(0);
  const [expandedKpi, setExpandedKpi] = useState<number | null>(null);
  const [openBranches, setOpenBranches] = useState<Set<number>>(new Set());
  const [openSupervisors, setOpenSupervisors] = useState<Set<string>>(new Set());

  const visibleKpiIds = useMemo(
    () => (kpiFilter === 0 ? kpiIds : [kpiFilter]),
    [kpiIds, kpiFilter]
  );
  const rows = useMemo(
    () => buildOutcomeRows(report.cells, metaByKey, kpiNames),
    [report.cells, metaByKey, kpiNames]
  );
  const groups = useMemo(
    () =>
      buildOutcomeGroups(
        rows.filter((r) => visibleKpiIds.includes(r.kpiGroupId)),
        visibleKpiIds
      ),
    [rows, visibleKpiIds]
  );

  useEffect(() => {
    if (!groups.length) return;
    setOpenBranches((old) => (old.size ? old : new Set([groups[0]!.id])));
    setOpenSupervisors((old) => (old.size ? old : new Set([groups[0]!.supervisors[0]!.key])));
  }, [groups]);
  // KPI ustunlari default yopiq: yopiq holda jami fakt, bosilganda usullar ochiladi.
  useEffect(() => {
    setExpandedKpi((old) => (old != null && visibleKpiIds.includes(old) ? old : null));
  }, [visibleKpiIds]);

  const q = query.trim().toLowerCase();
  const forceOpen = q.length > 0;
  const branchOpen = (id: number) => forceOpen || openBranches.has(id);
  const supervisorOpen = (key: string) => forceOpen || openSupervisors.has(key);
  const matches = (agent: OutcomeAgentGroup) =>
    q === "" || `${agent.name} ${agent.code}`.toLowerCase().includes(q);
  const visibleGroups = groups
    .map((branch) => ({
      ...branch,
      supervisors: branch.supervisors
        .map((svr) => ({ ...svr, agents: svr.agents.filter(matches) }))
        .filter((svr) => svr.agents.length > 0)
    }))
    .filter((branch) => branch.supervisors.length > 0);

  const colWidths = [LABEL_WIDTH];
  for (const id of visibleKpiIds) {
    if (expandedKpi === id) colWidths.push(...DETAIL_WIDTHS);
    else colWidths.push(COMPACT_WIDTH);
  }
  colWidths.push(TOTAL_WIDTH);
  const minWidth = colWidths.reduce((a, b) => a + b, 0);
  const kpiName = (id: number) => kpiNames.find((g) => g.id === id)?.name ?? `KPI ${id}`;

  const toggleBranch = (id: number) =>
    setOpenBranches((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleSupervisor = (key: string) =>
    setOpenSupervisors((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const groupRow = (
    group: GroupTotals,
    label: string,
    agentCount: number,
    depth: number,
    open: boolean,
    onToggle: () => void
  ) => (
    <tr className="border-t border-[#e5ebe7] bg-[#f8faf9] text-[11px] text-[#4c6256]">
      <td className={cx(STICKY_LEFT, "px-3 py-2")} style={{ paddingLeft: 12 + depth * 18 }}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "Свернуть" : "Развернуть"} блок ${label}`}
          onClick={onToggle}
          className="flex w-full items-center gap-1.5 text-left font-semibold hover:text-brand-700"
        >
          <ChevronRight
            size={13}
            className={cx("shrink-0 transition-transform", open && "rotate-90")}
          />
          <span className="truncate">{label}</span>
          <Badge tone="neutral">{agentCount} агент</Badge>
        </button>
      </td>
      {visibleKpiIds.map((id) =>
        expandedKpi === id ? (
          <td
            key={id}
            colSpan={DETAIL_COLUMNS.length}
            className="numeric px-3 py-2 text-[10px] font-semibold"
          >
            {fmtBig(group.byKpi.get(id) ?? 0n)}{" "}
            <span className="font-normal text-[#98a69c]">факт итого</span>
            <span className="ml-2 font-normal text-[#98a69c]">
              {group.justified}/{group.count} черновик оправдался
            </span>
          </td>
        ) : (
          <td key={id} className="numeric px-3 py-2 font-semibold">
            {fmtBig(group.byKpi.get(id) ?? 0n)}
            <span className="block text-[9px] font-normal text-[#98a69c]">факт итого</span>
          </td>
        )
      )}
      <td className={cx(STICKY_RIGHT, "numeric px-3 py-2 font-bold text-brand-700")}>
        {fmtBig(group.total)}
        <span className="block text-[9px] font-normal text-[#98a69c]">
          {group.justified}/{group.count} оправдалось
        </span>
      </td>
    </tr>
  );

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8eee9] px-5 py-4">
        <div>
          <h3 className="section-title flex items-center gap-2">
            <BarChart3 size={16} className="text-brand-600" /> Результаты по сотрудникам × KPI
          </h3>
          <p className="mt-1 flex items-center gap-1 text-[10px] text-[#98a69c]">
            <Info size={11} /> Название KPI в строке не повторяется: в свёрнутом блоке — итог факта,
            по клику на KPI внутри раскрываются 5 методов и ближайший метод.
          </p>
          <p className="mt-0.5 text-[10px] text-[#a0aba4]">
            {periodLabelRu(source)} → {periodLabelRu(target)} · порог ±{tolerance}% · «оправдалось»
            по текущему методу черновика
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            className="field h-9 w-[168px] text-[11px]"
            aria-label="Поиск сотрудника"
            placeholder="Поиск сотрудника…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select
            aria-label="Фильтр KPI результатов"
            className="h-9 w-[172px] text-[11px]"
            value={kpiFilter}
            onChange={(e) => setKpiFilter(Number(e.target.value))}
          >
            <option value={0}>Все KPI</option>
            {kpiIds.map((id) => (
              <option key={id} value={id}>
                {kpiName(id)}
              </option>
            ))}
          </Select>
          <Button
            onClick={() => {
              setOpenBranches(new Set());
              setOpenSupervisors(new Set());
            }}
          >
            <RotateCcw size={12} /> Свернуть блоки
          </Button>
        </div>
      </div>

      {visibleGroups.length === 0 ? (
        <EmptyState
          title="Подходящая ячейка не найдена"
          description="Измените поиск или фильтр KPI."
        />
      ) : (
        <div
          className="overflow-x-auto"
          role="region"
          aria-label="Горизонтальная прокрутка деталей KPI результатов"
          tabIndex={0}
        >
          <table
            className="w-full table-fixed border-collapse text-left text-[11px] text-[#5d7264]"
            style={{ minWidth }}
            aria-label="Результаты методов предложения по сотрудникам и KPI"
          >
            <colgroup>
              {colWidths.map((width, index) => (
                <col key={index} style={{ width }} />
              ))}
            </colgroup>
            <thead className="table-head">
              <tr>
                <th rowSpan={expandedKpi ? 2 : 1} className={cx(STICKY_LEFT, "z-30 px-3 py-2.5")}>
                  СОТРУДНИК / БЛОК
                </th>
                {visibleKpiIds.map((id) => {
                  const open = expandedKpi === id;
                  return (
                    <th
                      key={id}
                      colSpan={open ? DETAIL_COLUMNS.length : 1}
                      rowSpan={open ? 1 : expandedKpi ? 2 : 1}
                      className="px-2 py-2.5"
                    >
                      <button
                        type="button"
                        aria-label={`${open ? "Свернуть" : "Развернуть"} столбец ${kpiName(id)}`}
                        onClick={() => setExpandedKpi(open ? null : id)}
                        className="flex w-full items-center gap-1.5 text-left hover:text-brand-700"
                      >
                        <ChevronRight
                          size={12}
                          className={cx("shrink-0 transition-transform", open && "rotate-90")}
                        />
                        <span className="truncate">{kpiName(id)}</span>
                        {open && <Badge tone="green">детали · прокрутите →</Badge>}
                      </button>
                    </th>
                  );
                })}
                <th rowSpan={expandedKpi ? 2 : 1} className={cx(STICKY_RIGHT, "z-30 px-3 py-2.5")}>
                  ИТОГО
                </th>
              </tr>
              {expandedKpi != null && (
                <tr>
                  {DETAIL_COLUMNS.map((h) => (
                    <th key={h} className="px-2 py-2 text-[9px] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              )}
            </thead>
            <tbody>
              {visibleGroups.map((branch) => (
                <Fragment key={branch.id}>
                  {groupRow(branch, branch.name, branch.agentCount, 0, branchOpen(branch.id), () =>
                    toggleBranch(branch.id)
                  )}
                  {branchOpen(branch.id) &&
                    branch.supervisors.map((svr) => (
                      <Fragment key={svr.key}>
                        {groupRow(
                          svr,
                          svr.name,
                          svr.agents.length,
                          1,
                          supervisorOpen(svr.key),
                          () => toggleSupervisor(svr.key)
                        )}
                        {supervisorOpen(svr.key) &&
                          svr.agents.map((agent) => (
                            <tr
                              key={agent.key}
                              className="border-t border-[#edf1ee] hover:bg-[#fafcfb]"
                            >
                              <td
                                className={cx(STICKY_LEFT_BODY, "px-3 py-2 whitespace-nowrap")}
                                style={{ paddingLeft: 12 + 2 * 18 }}
                              >
                                <span className="font-medium">{agent.name}</span>
                              </td>
                              {visibleKpiIds.map((id) =>
                                expandedKpi === id ? (
                                  <Fragment key={id}>
                                    <OutcomeDetailCells
                                      row={agent.byKpi.get(id)}
                                      id={id}
                                      employeeName={agent.name}
                                    />
                                  </Fragment>
                                ) : (
                                  <OutcomeCompactCell
                                    key={id}
                                    row={agent.byKpi.get(id)}
                                    id={id}
                                    employeeName={agent.name}
                                    onExpand={setExpandedKpi}
                                  />
                                )
                              )}
                              <td
                                className={cx(STICKY_RIGHT_BODY, "numeric px-3 py-2 font-semibold")}
                              >
                                {fmtBig(agent.total)}
                                <span className="block text-[9px] font-normal text-[#98a69c]">
                                  {agent.justified}/{agent.count} оправдалось
                                </span>
                              </td>
                            </tr>
                          ))}
                      </Fragment>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-[#e8eee9] px-5 py-3 text-[10px] text-[#8b9a90]">
        <span>Обозначения:</span>
        <VerdictBadge verdict="justified" />
        <VerdictBadge verdict="over" />
        <VerdictBadge verdict="under" />
        <VerdictBadge verdict="no_data" />
      </div>
    </section>
  );
}
