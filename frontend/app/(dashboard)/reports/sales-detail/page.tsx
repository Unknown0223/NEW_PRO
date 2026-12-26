"use client";

/**
 * Детальный отчёт по продажам (Pivot) — Virtual Pivot, SalesDoc `/pivot/saleDetail`.
 * Dataset: `universal-sales` (same grain as wave 1).
 */
import { SalesDetailVirtualPivotWorkspace } from "@/components/reports/sales-detail/sales-detail-virtual-pivot-workspace";

export default function ReportSalesDetailPage() {
  return <SalesDetailVirtualPivotWorkspace />;
}