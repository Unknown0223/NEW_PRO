import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";

const PICKER_KEYS = [
  "cash.rashody_klienta.view",
  "cash.rashody_klienta.create",
  "cash.rashody.view",
  "cash.rashody.create"
] as const;

describe("F6 cash desk picker keys match handler", () => {
  it("GET /cash-desks guard includes expense picker keys", () => {
    const keys = matchRule("GET", "/api/:slug/cash-desks")?.anyOf ?? [];
    expect(keys).toEqual(expect.arrayContaining([...PICKER_KEYS]));
  });

  it("cash-desks handler cashDeskView includes the same expense picker keys", () => {
    const src = readFileSync(join(__dirname, "../src/modules/cash-desks/cash-desks.route.ts"), "utf8");
    const block = src.match(/const cashDeskView = requireAnyPermission\(\[([\s\S]*?)\]\);/);
    expect(block).not.toBeNull();
    for (const key of PICKER_KEYS) {
      expect(block![1]).toContain(`"${key}"`);
    }
  });

  it("GET /clients/:id/payments is not swallowed by clients.klient.view only", () => {
    const keys = matchRule("GET", "/api/:slug/clients/:id/payments")?.anyOf ?? [];
    expect(keys).toEqual(expect.arrayContaining(["cash.oplaty_klientov.view", "clients.klient.view"]));
    expect(keys).not.toEqual(["clients.klient.view"]);
  });

  it("client and order payment read handlers use permission keys, not payment web roles only", () => {
    const src = readFileSync(join(__dirname, "../src/modules/payments/payments.route.read.ts"), "utf8");
    expect(src).toMatch(/\/clients\/:id\/payments[\s\S]{0,280}requireAnyPermission/);
    expect(src).toMatch(/\/orders\/:id\/payments[\s\S]{0,280}requireAnyPermission/);
  });
});
