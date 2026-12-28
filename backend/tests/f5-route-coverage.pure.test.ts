import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";

const F5_ROUTES: Array<{ method: string; path: string }> = [
  { method: "GET", path: "/api/:slug/orders" },
  { method: "POST", path: "/api/:slug/orders" },
  { method: "GET", path: "/api/:slug/orders/:id" },
  { method: "GET", path: "/api/:slug/orders/create-context" },
  { method: "GET", path: "/api/:slug/refusals" },
  { method: "GET", path: "/api/:slug/returns" },
  { method: "GET", path: "/api/:slug/order-automation" },
  { method: "GET", path: "/api/:slug/linkage/options" },
  { method: "GET", path: "/api/:slug/settings/document-edit-lock" },
  { method: "GET", path: "/api/:slug/orders/consignment-auto/settings" },
  { method: "PATCH", path: "/api/:slug/orders/consignment-auto/settings" },
  { method: "POST", path: "/api/:slug/orders/consignment-auto/convert" },
  { method: "GET", path: "/api/:slug/orders/consignment-transfers" },
  { method: "GET", path: "/api/:slug/stream/orders" },
  { method: "GET", path: "/api/:slug/warehouses" }
];

describe("F5 route permission coverage", () => {
  for (const route of F5_ROUTES) {
    it(`${route.method} ${route.path} has a permission rule`, () => {
      expect(matchRule(route.method, route.path), `${route.method} ${route.path}`).not.toBeNull();
    });
  }

  it("PATCH consignment-auto settings uses orders consignment keys, not staff consignment", () => {
    const keys = matchRule("PATCH", "/api/:slug/orders/consignment-auto/settings")?.anyOf ?? [];
    expect(keys).toContain("settings.orders_consignment.update");
    expect(keys).not.toContain("staff.konsignatsiya.update");
  });

  it("GET consignment-auto settings uses orders consignment view", () => {
    const keys = matchRule("GET", "/api/:slug/orders/consignment-auto/settings")?.anyOf ?? [];
    expect(keys).toContain("settings.orders_consignment.view");
  });

  it("GET stream/orders is not the generic orders list rule only", () => {
    const keys = matchRule("GET", "/api/:slug/stream/orders")?.anyOf ?? [];
    expect(keys).toEqual(
      expect.arrayContaining(["orders.zakaz.view", "invoices.sborochnye.view"])
    );
  });

  it("GET orders/:id allows invoice view keys used by skladchik lists", () => {
    const keys = matchRule("GET", "/api/:slug/orders/:id")?.anyOf ?? [];
    expect(keys).toEqual(
      expect.arrayContaining(["orders.zakaz.view", "invoices.sborochnye.view", "invoices.otgruzochnye.view"])
    );
  });

  it("GET warehouses stays available to invoice filters", () => {
    const keys = matchRule("GET", "/api/:slug/warehouses")?.anyOf ?? [];
    expect(keys).toEqual(
      expect.arrayContaining([
        "invoices.sborochnye.view",
        "invoices.otgruzochnye.view",
        "invoices.vozvratnye.view"
      ])
    );
  });

  it("POST /orders uses structured create keys", () => {
    const keys = matchRule("POST", "/api/:slug/orders")?.anyOf ?? [];
    expect(keys).toContain("orders.sozdanie.create");
  });
});

