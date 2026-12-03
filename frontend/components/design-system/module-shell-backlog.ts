/**
 * Stage 3 — shell / page-header migration tracking.
 * Not pixel-perfect coverage of ~260 pages.
 */

export const MODULE_SHELL_PRIORITY_MIGRATED = [
  "dashboard/app-shell (skip + main landmark)",
  "dashboard/page-header",
  "reports/report-placeholder (stub UX)",
  "forbidden page (presentation wrapper)",
  "orders/orders-filters-panel header",
  "payments/payment-history-page-header",
  "tabel/tabel-marks-workspace header",
  "tabel/tabel-visits-workspace header",
  "access/history page header",
  "settings/cash-desks page header",
  "clients/map page header",
  "clients/client-merge-workspace header",
  "clients/group-processing list workspace header",
  "clients/group-processing territory header",
  "clients/group-processing ops header",
  "clients/group-processing attrs header",
  "clients/group-processing debt header",
  "clients/group-processing team header",
  "clients/group-processing misc header",
  "clients/balance-detail + merge-compare + audit-snapshot chrome",
  "clients/visit-planner shell header",
  "access/role-defaults page header",
  "stock/transfer-amaliyot workspace header",
  "stock/transfers journal page header",
  "tabel/devices analytics workspace header",
  "tabel/analytics workspace header",
  "tabel/shifts workspace header",
  "tabel/corrections workspace header",
  "tabel/absence-requests workspace header",
  "tabel/clearance workspace header",
  "tabel/agent-norm workspace header",
  "plans/daily-kpi workspace header",
  "plans/setup planning-top-bar header",
  "plans/taklifiy-reja shell header",
  "payroll/kit PayrollPageTitle",
  "assistant/workspace header",
  "reports/virtual-pivot shared PageHeader (19 workspaces)",
  "reports/flat + photo + excel + client-sales + shipments headers",
  "reports/staff-attendance + builders headers",
  "reports/pivot toolbar strip → PivotToolbar (4 + builder)",
  "reports/pivot filter chrome → PivotFilterPanel (FlatReport + dataset + WDR + FILTER_PANEL)",
  "clients/balances PageHeader + DataTableSurface chrome"
] as const;

export const MODULE_SHELL_SMOKE_MODULES = [
  "Dashboard",
  "Orders",
  "Payments",
  "Clients",
  "Warehouse/Stock",
  "Kassa",
  "Tabel",
  "HR/Users",
  "Access",
  "Reports",
  "Plans",
  "Settings",
  "Payroll",
  "AI/Assistant"
] as const;

/** Deeper PageHeader / filter chrome still open (strangler). */
export const MODULE_SHELL_HEADER_BACKLOG = [] as const;

/** Stage 5 gate landed — see docs/superpowers/specs/2026-12-02-salec-ds-stage5-audit.md */
export const STAGE5_GATE = {
  hardcodeAudit: "npm run audit:salec-hardcode",
  allowlist: "scripts/legacy-salec-color-hardcode.txt",
  axeSmoke: "frontend/e2e/a11y-smoke.spec.ts",
  auditDoc: "docs/superpowers/specs/2026-12-02-salec-ds-stage5-audit.md"
} as const;
