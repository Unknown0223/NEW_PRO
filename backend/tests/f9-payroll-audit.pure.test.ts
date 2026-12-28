import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";

const src = (rel: string) => readFileSync(join(__dirname, "../src", rel), "utf8");

describe("F9 payroll and bonus RBAC matchRule", () => {
  it("POST bonus-rules preview-qty requires bonus or discount view", () => {
    const rule = matchRule("POST", "/api/:slug/bonus-rules/:id/preview-qty");
    expect(rule).not.toBeNull();
    expect(rule!.anyOf).toEqual(expect.arrayContaining(["settings.bonusy.view", "settings.skidki.view"]));
  });

  it("POST employee-configs import allows import or update", () => {
    const rule = matchRule("POST", "/api/:slug/payroll/employee-configs/import");
    expect(rule?.anyOf).toEqual(expect.arrayContaining(["staff.zarplaty.update", "staff.zarplaty.import"]));
  });

  it("GET bonus-rules allows strategy view for strategy member picker", () => {
    const rule = matchRule("GET", "/api/:slug/bonus-rules");
    expect(rule?.anyOf).toContain("settings.bonus_strategiya.view");
  });

  it("GET agents and clients allow bonus settings pickers", () => {
    expect(matchRule("GET", "/api/:slug/agents")?.anyOf).toEqual(
      expect.arrayContaining(["settings.bonusy.view", "settings.skidki.view", "settings.bonus_strategiya.view"])
    );
    expect(matchRule("GET", "/api/:slug/clients")?.anyOf).toEqual(
      expect.arrayContaining(["settings.bonusy.view", "settings.skidki.view"])
    );
  });

  it("GET settings/profile allows payroll and bonus branch catalogs", () => {
    const keys = matchRule("GET", "/api/:slug/settings/profile")?.anyOf ?? [];
    expect(keys).toEqual(
      expect.arrayContaining([
        "staff.zarplaty.view",
        "settings.bonusy.view",
        "settings.skidki.view",
        "settings.bonus_strategiya.view"
      ])
    );
  });
});

describe("F9 payroll tenant and display contracts", () => {
  it("payroll route helper still binds tenant context", () => {
    expect(src("modules/payroll/payroll.route-helpers.ts")).toMatch(/ensureTenantContext/);
  });

  it("GET payroll settings handler includes finance advance view", () => {
    expect(src("modules/payroll/payroll.route.catalog.ts")).toMatch(
      /payroll\/settings[\s\S]*finance\.avans\.view/
    );
  });
});
