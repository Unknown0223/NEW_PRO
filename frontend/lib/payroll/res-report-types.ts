export type ResKpiTotals = {
  plan: number;
  ord: number;
  ret: number;
  fact: number;
  pct: number;
};

export type ResKpiCell = ResKpiTotals & { label: string };

export type ResGridView = {
  fix: number;
  road: number;
  nollash: number;
  kpi: number[];
  totalKpi: number;
  itog: number;
};

export type ResPayrollView = {
  fix: number;
  road: number;
  nollash: number | null;
  kpi: number[];
  obshiy: number | null;
  dopBonus: number | null;
  uchrBonus: number | null;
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

export type ResMainBlockSpec = {
  id: string;
  definedName: string;
  label: string;
  fromCol: string;
  toCol: string;
};

export type ResLayoutView = {
  kpiCount: number;
  lastCol: number;
  grid: { fix: string; road: string; nollash: string; kpi: string[]; total: string; itog: string };
  kpiBlocks: Array<{ idx: number; plan: string; ord: string; ret: string; fact: string; pct: string; bonusCol: string; gridCol: string }>;
  total: { plan: string; ord: string; ret: string; fact: string; pct: string };
  clients: { okb: string; akb: string };
  payroll: { fix: string; road: string; nollash: string; kpi: string[]; obshiy: string; dop: string; uchr: string; oylik: string };
  cash: { kirim: string; rasxod: string };
  delivery: { total: string; days: string; name: string; fix: string; road: string; plan: string };
  blocks: ResMainBlockSpec[];
};

export type ResSummaryMetrics = {
  year: number;
  month: number;
  sheetName: string;
  reportDateYmd: string;
  planWorkDays: number;
  elapsedWorkDays: number;
  teamCount: number;
  agentCount: number;
  vacantCount: number;
  totalPlan: number;
  totalOrders: number;
  totalReturns: number;
  totalFact: number;
  factPct: number;
  totalKirim: number;
  totalPayroll: number;
  totalDeliveryPayroll: number;
  totalDebt: number;
  dailySales: number;
  dailyProgramCash: number;
  dailyCashDesk: number;
  salesRowCount: number;
  paymentRowCount: number;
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
  shareExpiresAt?: string;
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

/** Exact `NOYABR_2026` palette mirroring `backend/src/modules/payroll/res-report/res-report.styles.ts`. */
export const RES_PALETTE = {
  navy: "#1F3864",
  groupBlue: "#2E75B6",
  purple: "#7030A0",
  gold: "#FFD700",
  white: "#FFFFFF",
  black: "#0F172A",
  agentFill: "#DEEAF1",
  svrFill: "#8FAADC",
  sepFill: "#D9E1F2",
  spacer: "#EEF2F7",
  border: "#BFBFBF",
  borderDark: "#64748B",
  tabMain: "#0070C0",
  alertBg: "#FFC7CE",
  alertFg: "#9C0006",
  rowHighlight: "#FFF4CC"
} as const;

export type ResExpandState = {
  attendance: boolean;
  grid: boolean;
  kpi: Record<number, boolean>;
  total: boolean;
  clients: boolean;
  payroll: boolean;
  delivery: boolean;
};

export const EMPTY_EXPAND: ResExpandState = {
  attendance: false,
  grid: false,
  kpi: {},
  total: false,
  clients: false,
  payroll: false,
  delivery: false
};

export type ResFilterParams = {
  branches: string[];
  region: string;
  query: string;
  onlyVacant: boolean;
};

export type FilteredTeamView = ResTeamBlockView & { partialMatch: boolean };

export type FilteredResView = {
  teams: FilteredTeamView[];
  grand: ResGrandTotalsView;
  isFiltered: boolean;
  matchedAgents: number;
  totalAgents: number;
};

export * from "./res-report-helpers";
