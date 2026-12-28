import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

const cases = [
  ["stock-balances", "StockBalancesVirtualPivotWorkspace", "STOCK_BALANCES_PIVOT_DATASET_ID", "stock_balances", "wave 9"],
  ["stock-receipts", "StockReceiptsVirtualPivotWorkspace", "STOCK_RECEIPTS_PIVOT_DATASET_ID", "stock_receipts", "wave 10"],
  ["cash-transactions", "CashTransactionsVirtualPivotWorkspace", "CASH_TRANSACTIONS_PIVOT_DATASET_ID", "cash_transactions", "wave 11"],
  ["expenses-pivot", "ExpensesPivotVirtualPivotWorkspace", "EXPENSES_PIVOT_DATASET_ID", "expenses", "wave 12"]
] as const;

describe("pivot waves 9–12", () => {
  it.each(cases)("%s page contract", (slug, workspace, constName, datasetId, waveTag) => {
    const page = readFileSync(join(frontendRoot, `app/(dashboard)/reports/${slug}/page.tsx`), "utf8");
    expect(page).toMatch(new RegExp(workspace));
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(new RegExp(waveTag, "i"));
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(new RegExp(`${constName}\\s*=\\s*["']${datasetId}["']`));
  });
});