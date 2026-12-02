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
  "clients/map page header"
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
  "clients/* workspaces",
  "stock/*",
  "reports/* (non-stub pages)",
  "plans/*",
  "payroll sheets chrome",
  "tabel remaining workspaces (devices, analytics, …)",
  "access/role-defaults",
  "assistant / AI surfaces"
] as const;
