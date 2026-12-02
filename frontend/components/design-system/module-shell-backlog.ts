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
  "access/role-defaults page header",
  "stock/transfer-amaliyot workspace header",
  "tabel/devices analytics workspace header",
  "tabel/analytics workspace header",
  "plans/daily-kpi workspace header",
  "plans/setup planning-top-bar header",
  "plans/taklifiy-reja shell header",
  "payroll/kit PayrollPageTitle",
  "assistant/workspace header"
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

/** Deeper PageHeader adoption still open (strangler). */
export const MODULE_SHELL_HEADER_BACKLOG = [
  "clients/* remaining workspaces (attrs/debt/team/…)",
  "stock/* remaining",
  "reports/* non-stub page chrome",
  "tabel remaining workspaces (shifts/clearance/…)"
] as const;

/** Stage 5 gate landed — see docs/superpowers/specs/2026-12-02-salec-ds-stage5-audit.md */
export const STAGE5_GATE = {
  hardcodeAudit: "npm run audit:salec-hardcode",
  allowlist: "scripts/legacy-salec-color-hardcode.txt",
  axeSmoke: "frontend/e2e/a11y-smoke.spec.ts",
  auditDoc: "docs/superpowers/specs/2026-12-02-salec-ds-stage5-audit.md"
} as const;
