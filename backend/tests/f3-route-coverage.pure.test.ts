import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";

const F3_ROUTES: Array<{ method: string; path: string }> = [
  { method: "GET", path: "/api/:slug/clients" },
  { method: "GET", path: "/api/:slug/clients/references" },
  { method: "GET", path: "/api/:slug/clients/duplicate-candidates" },
  { method: "GET", path: "/api/:slug/clients/creator-territory-options" },
  { method: "GET", path: "/api/:slug/clients/export" },
  { method: "GET", path: "/api/:slug/clients/1" },
  { method: "GET", path: "/api/:slug/clients/1/balance-ledger" },
  { method: "GET", path: "/api/:slug/clients/1/balance-movements" },
  { method: "POST", path: "/api/:slug/clients/1/balance-movements" },
  { method: "GET", path: "/api/:slug/clients/1/debtor-creditor-monthly" },
  { method: "GET", path: "/api/:slug/clients/1/reconciliation" },
  { method: "GET", path: "/api/:slug/clients/1/reconciliation-pdf" },
  { method: "GET", path: "/api/:slug/clients/1/sales-analytics" },
  { method: "GET", path: "/api/:slug/equipment" },
  { method: "GET", path: "/api/:slug/clients/import-update-template" },
  { method: "GET", path: "/api/:slug/client-balances" },
  { method: "GET", path: "/api/:slug/client-balances/consignment" },
  { method: "GET", path: "/api/:slug/client-balances/territory-options" },
  { method: "GET", path: "/api/:slug/opening-balances" },
  { method: "GET", path: "/api/:slug/opening-balances/import-template" },
  { method: "POST", path: "/api/:slug/opening-balances/1/restore" },
  { method: "GET", path: "/api/:slug/consignment/agents" },
  { method: "GET", path: "/api/:slug/consignment/limits/proposal" }
];

describe("F3 route permission coverage", () => {
  for (const route of F3_ROUTES) {
    it(`${route.method} ${route.path} has a permission rule`, () => {
      expect(matchRule(route.method, route.path), `${route.method} ${route.path}`).not.toBeNull();
    });
  }

  it("POST balance-movements requires client balance update", () => {
    expect(matchRule("POST", "/api/:slug/clients/1/balance-movements")?.anyOf).toEqual([
      "cash.balansy_klientov.update"
    ]);
  });

  it("GET clients/references stays a picker for slots orders and cash", () => {
    expect(matchRule("GET", "/api/:slug/clients/references")?.anyOf).toEqual(
      expect.arrayContaining([
        "clients.klient.view",
        "work_slots.raboche_mesto.view",
        "orders.zakaz.view",
        "cash.balansy_klientov.view",
        "clients.obedinenie.view"
      ])
    );
    expect(matchRule("GET", "/api/:slug/clients")?.anyOf).not.toContain("work_slots.raboche_mesto.view");
  });

  it("GET duplicate-candidates uses merge view, not only client view", () => {
    expect(matchRule("GET", "/api/:slug/clients/duplicate-candidates")?.anyOf).toEqual([
      "clients.obedinenie.view"
    ]);
  });

  it("opening-balance import template uses create or update, not view", () => {
    expect(matchRule("GET", "/api/:slug/opening-balances/import-template")?.anyOf).toEqual([
      "cash.nachalnye_balansy.create",
      "cash.nachalnye_balansy.update"
    ]);
    expect(matchRule("POST", "/api/:slug/opening-balances/import.xlsx")?.anyOf).toEqual([
      "cash.nachalnye_balansy.create",
      "cash.nachalnye_balansy.update"
    ]);
  });
});
