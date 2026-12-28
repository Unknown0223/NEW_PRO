/**
 * Seam: VP filter dateRange keys must match BE query schemas that require date_from/date_to.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

describe("VP reports requiring date_from/date_to", () => {
  it("cash-transactions filter uses date_from/date_to", () => {
    const src = read(
      "components/reports/cash-transactions/cash-transactions-filter-config.ts"
    );
    expect(src).toMatch(/fromKey:\s*["']date_from["']/);
    expect(src).toMatch(/toKey:\s*["']date_to["']/);
  });

  it("stock-receipts filter uses date_from/date_to", () => {
    const src = read("components/reports/stock-receipts/stock-receipts-filter-config.ts");
    expect(src).toMatch(/fromKey:\s*["']date_from["']/);
    expect(src).toMatch(/toKey:\s*["']date_to["']/);
  });
});

describe("VP workspaces surface dataset errors", () => {
  it("every virtual-pivot workspace uses virtualPivotEmptyMessage", () => {
    const reports = join(root, "components/reports");
    const files: string[] = [];
    for (const dir of readdirSync(reports)) {
      const p = join(reports, dir);
      if (!statSync(p).isDirectory()) continue;
      for (const f of readdirSync(p)) {
        if (f.endsWith("virtual-pivot-workspace.tsx")) files.push(join(p, f));
      }
    }
    expect(files.length).toBeGreaterThanOrEqual(16);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toMatch(/virtualPivotEmptyMessage/);
    }
  });
});

describe("VP FE hooks dataset paths exist on BE routes", () => {
  const pairs: Array<{ hook: string; pathFragment: string; routeFile: string }> = [
    {
      hook: "components/reports/universal-sales/use-universal-sales-pivot.ts",
      pathFragment: "/reports/universal-sales/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.universal-sales.ts"
    },
    {
      hook: "components/reports/sales-detail/use-sales-detail-pivot.ts",
      pathFragment: "/reports/universal-sales/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.universal-sales.ts"
    },
    {
      hook: "components/reports/stock-balances/use-stock-balances-pivot.ts",
      pathFragment: "/reports/stock-balances/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.stock-balances.ts"
    },
    {
      hook: "components/reports/stock-receipts/use-stock-receipts-pivot.ts",
      pathFragment: "/reports/stock-receipts/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.stock-receipts.ts"
    },
    {
      hook: "components/reports/cash-transactions/use-cash-transactions-pivot.ts",
      pathFragment: "/reports/cash-transactions/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.cash-transactions.ts"
    },
    {
      hook: "components/reports/expeditor-visits/use-expeditor-visits-pivot.ts",
      pathFragment: "/reports/expeditor-visits/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.expeditor-visits.ts"
    },
    {
      hook: "components/reports/rfm/use-rfm-pivot.ts",
      pathFragment: "/reports/rfm/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.rfm.ts"
    },
    {
      hook: "components/reports/inventory/use-inventory-pivot.ts",
      pathFragment: "/reports/inventory/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.inventory.ts"
    },
    {
      hook: "components/reports/shelf-returns/use-shelf-returns-pivot.ts",
      pathFragment: "/reports/shelf-returns/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.shelf-returns.ts"
    },
    {
      hook: "components/reports/universal-visits/use-universal-visits-pivot.ts",
      pathFragment: "/reports/universal-visits/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.universal-visits.ts"
    },
    {
      hook: "components/reports/universal-bonuses/use-universal-bonuses-pivot.ts",
      pathFragment: "/reports/universal-bonuses/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.universal-bonuses.ts"
    },
    {
      hook: "components/reports/universal-discounts/use-universal-discounts-pivot.ts",
      pathFragment: "/reports/universal-discounts/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.universal-discounts.ts"
    },
    {
      hook: "components/reports/expenses-pivot/use-expenses-pivot.ts",
      pathFragment: "/reports/expenses-pivot/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.expenses-pivot.ts"
    },
    {
      hook: "components/reports/plan-agents/use-plan-agents-pivot.ts",
      pathFragment: "/reports/plan-agents/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.plan-agents.ts"
    },
    {
      hook: "components/reports/equipment-pivot/use-equipment-pivot.ts",
      pathFragment: "/reports/equipment-pivot/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.equipment-pivot.ts"
    },
    {
      hook: "components/reports/inventory-dashboard/use-inventory-dashboard-pivot.ts",
      pathFragment: "/reports/inventory-dashboard/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.inventory-dashboard.ts"
    },
    {
      hook: "components/reports/lot-balances/use-lot-balances-pivot.ts",
      pathFragment: "/reports/lot-balances/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.lot-balances.ts"
    },
    {
      hook: "components/reports/user-access/use-user-access-pivot.ts",
      pathFragment: "/reports/user-access/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.user-access.ts"
    },
    {
      hook: "components/reports/tasks/tasks-virtual-pivot-workspace.tsx",
      pathFragment: "/reports/tasks/dataset",
      routeFile: "../backend/src/modules/reports/reports.route.tasks.ts"
    }
  ];

  for (const p of pairs) {
    it(`${p.hook} → ${p.pathFragment}`, () => {
      const hook = read(p.hook);
      expect(hook).toContain(p.pathFragment);
      const route = readFileSync(join(root, p.routeFile), "utf8");
      expect(route).toContain(p.pathFragment);
    });
  }
});
