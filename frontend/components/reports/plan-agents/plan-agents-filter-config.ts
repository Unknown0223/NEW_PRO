import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const PLAN_AGENTS_PIVOT_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "select",
    paramKey: "direction_id",
    optionsFrom: "directions",
    defaultValue: "",
    placeholder: "Направление"
  },
  {
    kind: "multiSelect",
    paramKey: "supervisor_ids",
    optionsFrom: "supervisors",
    placeholder: "Супервайзер"
  },
  {
    kind: "multiSelect",
    paramKey: "agent_ids",
    optionsFrom: "agents",
    placeholder: "Агент"
  },
  {
    kind: "multiSelect",
    paramKey: "branches",
    optionsFrom: "branches",
    placeholder: "Филиал"
  }
];

export const PLAN_AGENTS_PIVOT_FILTER_CONFIG = {
  title: "План по агентам (Pivot)",
  description: "KPI план по агентам (SalesDoc /report/planning, wave 13).",
  apiPath: "plan-agents",
  exportPermission: "reports.dnevnye_kpi_plany.view",
  exportFilename: "plan-agents-pivot.xlsx",
  tablePrefsId: "report.plan-agents.vp.v1",
  filterGridCols: 9,
  filterFields: PLAN_AGENTS_PIVOT_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "agent_id"
} as FlatReportConfig;