import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";

const F4_ROUTES: Array<{ method: string; path: string }> = [
  { method: "GET", path: "/api/:slug/stock" },
  { method: "POST", path: "/api/:slug/stock/receipts" },
  { method: "GET", path: "/api/:slug/stock/import-template" },
  { method: "POST", path: "/api/:slug/stock/import" },
  { method: "POST", path: "/api/:slug/stock/import/async" },
  { method: "GET", path: "/api/:slug/stock/balances" },
  { method: "GET", path: "/api/:slug/stock/balances/export" },
  { method: "GET", path: "/api/:slug/stock/by-date" },
  { method: "GET", path: "/api/:slug/stock/recommended" },
  { method: "GET", path: "/api/:slug/stock/material-report" },
  { method: "GET", path: "/api/:slug/stock/receipts-report" },
  { method: "GET", path: "/api/:slug/stock/receipts-report/daily" },
  { method: "GET", path: "/api/:slug/stock/corrections" },
  { method: "GET", path: "/api/:slug/stock/correction-workspace" },
  { method: "POST", path: "/api/:slug/stock/corrections/bulk" },
  { method: "GET", path: "/api/:slug/goods-receipts" },
  { method: "POST", path: "/api/:slug/goods-receipts" },
  { method: "GET", path: "/api/:slug/transfers" },
  { method: "POST", path: "/api/:slug/transfers" },
  { method: "GET", path: "/api/:slug/warehouse-blocks" },
  { method: "GET", path: "/api/:slug/warehouse-blocks/form-options" },
  { method: "GET", path: "/api/:slug/stock-takes" },
  { method: "GET", path: "/api/:slug/warehouses" },
  { method: "GET", path: "/api/:slug/warehouses/pickers" },
  { method: "GET", path: "/api/:slug/suppliers" },
  { method: "GET", path: "/api/:slug/suppliers/accounting/balances" },
  { method: "GET", path: "/api/:slug/suppliers/accounting/payments" },
  { method: "GET", path: "/api/:slug/suppliers/accounting/reconciliation" },
  { method: "GET", path: "/api/:slug/linkage/options" }
];

describe("F4 route permission coverage", () => {
  for (const route of F4_ROUTES) {
    it(`${route.method} ${route.path} has a permission rule`, () => {
      expect(matchRule(route.method, route.path), `${route.method} ${route.path}`).not.toBeNull();
    });
  }

  it("GET stock import template uses receipt import keys, not balances view", () => {
    const keys = matchRule("GET", "/api/:slug/stock/import-template")?.anyOf ?? [];
    expect(keys).toEqual(
      expect.arrayContaining(["warehouse.postuplenie.import", "warehouse.postuplenie.create"])
    );
    expect(keys).not.toContain("warehouse.ostatki.view");
  });

  it("GET linkage/options stays available to clients and orders", () => {
    expect(matchRule("GET", "/api/:slug/linkage/options")?.anyOf).toEqual(
      expect.arrayContaining(["clients.klient.view", "orders.zakaz.view"])
    );
  });

  it("GET supplier reconciliation uses balances view", () => {
    expect(matchRule("GET", "/api/:slug/suppliers/accounting/reconciliation")?.anyOf).toEqual([
      "suppliers.balansy.view"
    ]);
  });
});
