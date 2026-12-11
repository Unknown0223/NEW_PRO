"use client";

/**
 * FlatReport — НР отчёты (SalesDoc menu slot; fact table TBD).
 * Empty working report with stable columns + «Нет данных».
 */
import { FlatReportPage } from "@/components/reports/flat-report/flat-report-page";
import type { FlatReportConfig } from "@/components/reports/flat-report/types";

const config: FlatReportConfig = {
  title: "НР отчёты",
  description: "НР отчёты (слот SalesDoc; данные появятся при подключении домена НР).",
  apiPath: "nr",
  exportPermission: "reports.nr.export",
  exportFilename: "nr-otchyot.xlsx",
  tablePrefsId: "report.nr.v1",
  filterGridCols: 9,
  filterFields: [
    { kind: "dateRange" },
    { kind: "search", paramKey: "search", placeholder: "Поиск…" }
  ],
  columns: [
    { key: "doc_date", header: "Дата" },
    { key: "client_name", header: "Клиент", cellClassName: "font-medium" },
    { key: "agent_name", header: "Агент" },
    { key: "product_name", header: "Товар" },
    { key: "sku", header: "Код" },
    { key: "qty", header: "Кол-во", align: "right", format: "number" },
    { key: "amount", header: "Сумма", align: "right", format: "money" },
    { key: "nr_category", header: "Категория НР" },
    { key: "comment", header: "Комментарий" }
  ],
  totalsKeys: ["row_count", "qty_sum", "amount_sum"],
  totalsLabels: { row_count: "Строк", qty_sum: "Кол-во", amount_sum: "Сумма" },
  rowKey: "doc_date",
  countLabel: "Строк",
  showTableFooter: false
};

export default function ReportNrPage() {
  return <FlatReportPage {...config} />;
}
