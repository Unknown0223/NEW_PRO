import { describe, expect, it } from "vitest";
import {
  applyAccessScopeToTerritoryOptions,
  mergeClientBalanceTerritoryWheres
} from "../src/modules/client-balances/client-balances.territory-access";

describe("applyAccessScopeToTerritoryOptions", () => {
  const base = {
    regions: ["ANDIJON VILOYATI", "XORAZM VILOYATI", "TOSHKENT VILOYATI"],
    cities: ["Asaka", "Urganch", "Chirchiq"],
    districts: [],
    zones: ["FV", "SOUTH-WEST"],
    neighborhoods: [],
    branches: ["Andijon", "Xorazm", "Toshkent"]
  };

  it("null terms + null branches — o‘zgarmasin (admin)", () => {
    expect(applyAccessScopeToTerritoryOptions(base, null, null)).toEqual(base);
  });

  it("territory terms — oblast/zona kesiladi; shaharlar agent-scoped queryga qoladi", () => {
    const out = applyAccessScopeToTerritoryOptions(base, ["Xorazm", "XORAZM VILOYATI"], null);
    expect(out.regions).toEqual(["XORAZM VILOYATI"]);
    expect(out.regions).not.toContain("TOSHKENT VILOYATI");
    expect(out.regions).not.toContain("ANDIJON VILOYATI");
    // Shahar nomlari oblast termiga mos kelmasa ham — DISTINCT agent/client scope dan keladi
    expect(out.cities).toEqual(base.cities);
  });

  it("allowed branches — faqat ruxsat etilgan filiallar", () => {
    const out = applyAccessScopeToTerritoryOptions(base, null, ["Xorazm", "Andijon"]);
    expect(out.branches.sort()).toEqual(["Andijon", "Xorazm"]);
    expect(out.branches).not.toContain("Toshkent");
  });

  it("bo‘sh terms — oblast/zona/filial bo‘sh", () => {
    const out = applyAccessScopeToTerritoryOptions(base, [], []);
    expect(out.regions).toEqual([]);
    expect(out.zones).toEqual([]);
    expect(out.branches).toEqual([]);
  });
});

describe("mergeClientBalanceTerritoryWheres", () => {
  it("agent where yo‘q — base qoladi", () => {
    const base = { tenant_id: 1 };
    expect(mergeClientBalanceTerritoryWheres(base, null)).toEqual(base);
  });

  it("agent where bor — AND", () => {
    const base = { tenant_id: 1 };
    const agent = { agent_id: { in: [10, 20] } };
    expect(mergeClientBalanceTerritoryWheres(base, agent)).toEqual({
      AND: [base, agent]
    });
  });
});
