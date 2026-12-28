import type { KpiBlockCols, MainBlockSpec } from "./res-report.sheet-main.blocks";
import type { ResManualOverrides, ResSalaryGrid, ResSummaryMetrics } from "./res-report.types";

export type ResKpiCell = {
  label: string;
  plan: number;
  ord: number;
  ret: number;
  fact: number;
  pct: number;
};

export type ResKpiTotals = Omit<ResKpiCell, "label">;
export type ResGridView = ResSalaryGrid & { itog: number };

export type ResPayrollView = ResManualOverrides & {
  fix: number;
  road: number;
  kpi: number[];
  oylik: number;
};

export type ResDeliveryView = {
  userId: number | null;
  name: string;
  workedDays: number;
  fix: number;
  road: number;
  plan: number;
  total: number;
};

export type ResAgentRowView = {
  key: string;
  slotId: number | null;
  userId: number | null;
  code: string;
  fullName: string;
  branch: string;
  isVacant: boolean;
  isDismissed: boolean;
  dailyAttendance: Array<number | null>;
  workedDays: number;
  grid: ResGridView;
  kpis: ResKpiCell[];
  total: ResKpiTotals;
  okb: number;
  akb: number;
  payroll: ResPayrollView;
  kirim: number;
  delivery: ResDeliveryView | null;
};

export type ResSupervisorRowView = {
  slotId: number | null;
  userId: number | null;
  code: string;
  fullName: string;
  branch: string;
  dailyAttendance: Array<number | null>;
  workedDays: number;
  grid: ResGridView;
  kpis: ResKpiCell[];
  total: ResKpiTotals;
  okb: number;
  akb: number;
  payroll: ResPayrollView;
  kirim: number;
  rasxodPct: number;
  deliveryTotal: number;
};

export type ResTeamBlockView = {
  key: string;
  region: string;
  branch: string;
  label: string;
  kpiLabels: string[];
  showSeparator: boolean;
  includePayrollLabelsInSep: boolean;
  agents: ResAgentRowView[];
  supervisor: ResSupervisorRowView;
  teamRasxod: number;
};

export type ResGrandTotalsView = {
  kpis: ResKpiTotals[];
  total: ResKpiTotals;
  okb: number;
  akb: number;
  payroll: number;
  kirim: number;
  rasxod: number;
  rasxodPct: number;
  delivery: number;
};

export type ResLayoutView = {
  kpiCount: number;
  lastCol: number;
  grid: { fix: string; road: string; nollash: string; kpi: string[]; total: string; itog: string };
  kpiBlocks: Array<Pick<KpiBlockCols, "idx" | "plan" | "ord" | "ret" | "fact" | "pct" | "bonusCol" | "gridCol">>;
  total: { plan: string; ord: string; ret: string; fact: string; pct: string };
  clients: { okb: string; akb: string };
  payroll: { fix: string; road: string; nollash: string; kpi: string[]; obshiy: string; dop: string; uchr: string; oylik: string };
  cash: { kirim: string; rasxod: string };
  delivery: { total: string; days: string; name: string; fix: string; road: string; plan: string };
  blocks: MainBlockSpec[];
};

export type ResReportView = {
  tenantName: string;
  timeZone: string;
  year: number;
  month: number;
  daysInMonth: number;
  reportDateYmd: string;
  mainSheetName: string;
  planWorkDays: number;
  elapsedWorkDays: number;
  includeVacantSlots?: boolean;
  kpiThreshold: number;
  kpiCap: number;
  branches: string[];
  regions: string[];
  firstKpiLabels: string[];
  layout: ResLayoutView;
  teams: ResTeamBlockView[];
  grand: ResGrandTotalsView;
  summary: ResSummaryMetrics;
  generatedAtIso: string;
};
