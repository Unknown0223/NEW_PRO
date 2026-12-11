"use client";

/**
 * Универсальный отчёт по продажам — Virtual Pivot (line grain), SalesDoc `/pivot/sale`.
 */
import { UniversalSalesVirtualPivotWorkspace } from "@/components/reports/universal-sales/universal-sales-virtual-pivot-workspace";

export default function ReportUniversalSalesPage() {
  return <UniversalSalesVirtualPivotWorkspace />;
}