import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("stock-balances pivot filter-options query", () => {
  it("does not filter warehouses by deleted_at (Warehouse has is_active only)", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/stock-balances-report.filters.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/deleted_at/);
    expect(src).toMatch(/is_active:\s*true/);
    expect(src).toContain("getStockBalancesPivotFilterOptions");
  });
});

describe("stock-receipts pivot filter-options query", () => {
  it("does not filter warehouses by deleted_at", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/stock-receipts-report.filters.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/deleted_at/);
    expect(src).toMatch(/is_active:\s*true/);
  });
});

describe("cash-transactions pivot filter-options query", () => {
  it("does not filter cash desks by deleted_at (CashDesk has is_active only)", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/cash-transactions-report.filters.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/deleted_at/);
    expect(src).toMatch(/is_active:\s*true/);
  });
});
