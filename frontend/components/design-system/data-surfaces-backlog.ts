/**
 * Stage 2 backlog — pivot saved-chrome files not yet on PivotSavedChromeFeedback.
 * Do not mass-migrate in one PR.
 */
export const PIVOT_SAVED_CHROME_MIGRATED = [
  "reports/tasks/tasks-pivot-saved-chrome.tsx",
  "reports/inventory/inventory-pivot-saved-chrome.tsx",
  "reports/shelf-returns/shelf-returns-pivot-saved-chrome.tsx",
  "reports/lot-balances/lot-balances-pivot-saved-chrome.tsx",
  "reports/inventory-dashboard/inventory-dashboard-pivot-saved-chrome.tsx",
  "reports/universal-bonuses/universal-bonuses-pivot-saved-chrome.tsx",
  "reports/universal-sales/universal-sales-pivot-saved-chrome.tsx",
  "reports/stock-balances/stock-balances-pivot-saved-chrome.tsx",
  "reports/universal-visits/universal-visits-pivot-saved-chrome.tsx",
  "reports/expenses-pivot/expenses-pivot-saved-chrome.tsx",
  "reports/rfm/rfm-pivot-saved-chrome.tsx",
  "reports/equipment-pivot/equipment-pivot-saved-chrome.tsx",
  "reports/stock-receipts/stock-receipts-pivot-saved-chrome.tsx",
  "reports/expeditor-visits/expeditor-visits-pivot-saved-chrome.tsx",
  "reports/cash-transactions/cash-transactions-pivot-saved-chrome.tsx",
  "reports/plan-agents/plan-agents-pivot-saved-chrome.tsx",
  "reports/user-access/user-access-pivot-saved-chrome.tsx",
  "reports/universal-discounts/universal-discounts-pivot-saved-chrome.tsx"
] as const;

/**
 * Client Balances (~2k LOC) — presentation chrome on DS primitives.
 * Business queries / column prefs unchanged; legacy LOC allowlist remains.
 */
export const CLIENT_BALANCES_DS_STATUS =
  "migrated: PageHeader + DataTableSurface + salec action tokens (queries untouched)";

/** Saved-chrome list exhausted — further pivot work is toolbar/workspace chrome. */
export const PIVOT_SAVED_CHROME_BACKLOG = [] as const;
