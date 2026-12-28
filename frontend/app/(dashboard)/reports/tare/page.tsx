"use client";

/**
 * FlatReport — По тарам (client_equipment × spravochnik Тара).
 */
import { FlatReportPage } from "@/components/reports/flat-report/flat-report-page";
import type { FlatReportConfig } from "@/components/reports/flat-report/types";

const config: FlatReportConfig = {
  title: "По тарам",
  description: "Тара у клиентов (справочник «Тара» и оборудование с типом/видом тары).",
  apiPath: "tare",
  exportPermission: "reports.po_taram.export",
  exportFilename: "po-taram.xlsx",
  tablePrefsId: "report.tare.v1",
  filterGridCols: 9,
  filterFields: [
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
    },
    {
      kind: "select",
      paramKey: "tare_type",
      optionsFrom: "tare_types",
      defaultValue: "",
      placeholder: "Тип тары"
    },
    { kind: "search", paramKey: "search", placeholder: "Поиск…" }
  ],
  columns: [
    { key: "row_number", header: "#", cellClassName: "text-muted-foreground" },
    { key: "client_name", header: "Клиент", cellClassName: "font-medium" },
    { key: "agent_name", header: "Агент" },
    { key: "inventory_type", header: "Тип тары" },
    { key: "equipment_kind", header: "Вид" },
    { key: "serial_number", header: "Серийный №" },
    { key: "inventory_number", header: "Инв. №" },
    { key: "assigned_at", header: "Дата выдачи" },
    { key: "removed_at", header: "Дата снятия" },
    { key: "status", header: "Статус" },
    { key: "region", header: "Зона" },
    { key: "city", header: "Город" },
    { key: "note", header: "Комментарий" }
  ],
  totalsKeys: ["unit_count", "client_count"],
  totalsLabels: { unit_count: "Единиц", client_count: "Клиентов" },
  rowKey: "row_number",
  countLabel: "Строк",
  showTableFooter: false,
  clientTableSearch: {
    rowKeys: ["client_name", "agent_name", "inventory_type", "equipment_kind", "serial_number"],
    placeholder: "Фильтр в таблице…"
  },
  formatters: {
    assigned_at: (v) => {
      const s = String(v ?? "");
      return s ? s.slice(0, 16).replace("T", " ") : "—";
    },
    removed_at: (v) => {
      const s = String(v ?? "");
      return s ? s.slice(0, 16).replace("T", " ") : "—";
    }
  }
};

export default function ReportTarePage() {
  return <FlatReportPage {...config} />;
}
