import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const EQUIPMENT_PIVOT_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "select",
    paramKey: "status",
    optionsFrom: "statuses",
    defaultValue: "active",
    placeholder: "Статус"
  },
  {
    kind: "select",
    paramKey: "agent_id",
    optionsFrom: "agents",
    defaultValue: "",
    placeholder: "Агент"
  }
];

export const EQUIPMENT_PIVOT_FILTER_CONFIG = {
  title: "Список оборудования (Pivot)",
  description: "Оборудование клиентов (SalesDoc /directory/inventory, wave 14).",
  apiPath: "equipment-pivot",
  exportPermission: "clients.oborudovanie.export",
  exportFilename: "equipment-pivot.xlsx",
  tablePrefsId: "report.equipment-pivot.vp.v1",
  filterGridCols: 9,
  filterFields: EQUIPMENT_PIVOT_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "id"
} as FlatReportConfig;