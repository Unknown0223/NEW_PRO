import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";
import { formatAccessHistoryPersonLine } from "../src/modules/access/access-history-labels";
import {
  accessDimensionBranchLabel,
  accessDimensionBranchSeenKey,
  accessDimensionTradeDirectionLabel
} from "../src/modules/access/access-dimension-labels.pure";
import { sumBranchLinkCounts } from "../src/modules/access/access.route.shared";
import type { BranchDto } from "../src/modules/tenant-settings/tenant-settings.types";

const src = (rel: string) => readFileSync(join(__dirname, "../src", rel), "utf8");

describe("F12 governance RBAC matchRule", () => {
  it("login alerts list and detail require suspicious-login view", () => {
    expect(matchRule("GET", "/api/:slug/security/login-alerts")?.anyOf).toContain(
      "audit.podozritelnye_vhody.view"
    );
    expect(matchRule("GET", "/api/:slug/security/login-alerts/:id")?.anyOf).toContain(
      "audit.podozritelnye_vhody.view"
    );
  });

  it("login alerts export requires export, not only view", () => {
    expect(matchRule("GET", "/api/:slug/security/login-alerts/export")?.anyOf).toEqual([
      "audit.podozritelnye_vhody.export"
    ]);
  });

  it("login alert review and session revoke require update", () => {
    expect(matchRule("POST", "/api/:slug/security/login-alerts/:id/review")?.anyOf).toEqual([
      "audit.podozritelnye_vhody.update"
    ]);
    expect(matchRule("POST", "/api/:slug/security/login-alerts/9/revoke-sessions")?.anyOf).toEqual([
      "audit.podozritelnye_vhody.update"
    ]);
  });

  it("ip whitelist read accepts view or mutate keys; writes stay narrow", () => {
    const read = matchRule("GET", "/api/:slug/security/ip-whitelist")?.anyOf ?? [];
    expect(read).toContain("audit.podozritelnye_vhody.view");
    expect(read).toContain("audit.podozritelnye_vhody.create");
    expect(read).toContain("audit.podozritelnye_vhody.delete");
    expect(matchRule("POST", "/api/:slug/security/ip-whitelist")?.anyOf).toEqual([
      "audit.podozritelnye_vhody.create"
    ]);
    expect(matchRule("DELETE", "/api/:slug/security/ip-whitelist/:id")?.anyOf).toEqual([
      "audit.podozritelnye_vhody.delete"
    ]);
  });
});

describe("F12 access dimension labels", () => {
  it("branch and trade direction labels are names, stored keys stay separate", () => {
    expect(accessDimensionBranchLabel("Andijon", "AND")).toBe("Andijon");
    expect(accessDimensionBranchLabel("", "001")).toBe("001");
    expect(accessDimensionTradeDirectionLabel("Розница", "RET")).toBe("Розница");
    expect(accessDimensionTradeDirectionLabel("  ", "RET")).toBe("RET");
  });

  it("dimensions route uses name-only helpers and does not append codes", () => {
    const text = src("modules/access/access.route.dimensions.ts");
    expect(text).toMatch(/accessDimensionBranchLabel/);
    expect(text).toMatch(/accessDimensionTradeDirectionLabel/);
    expect(text).not.toMatch(/\$\{baseLabel\} \(\$\{code\}\)/);
    expect(text).not.toMatch(/\$\{r\.name\} \(\$\{r\.code/);
  });

  it("orphan payment labels resolve through the catalog name helper", () => {
    const text = src("modules/access/access.route.dimensions.ts");
    expect(text).toMatch(/resolvePaymentMethodRefToLabel/);
  });

  it("apostrophe branch aliases collapse to one visible name", () => {
    expect(accessDimensionBranchSeenKey("Farg'ona")).toBe(accessDimensionBranchSeenKey("Fargona"));
    expect(accessDimensionBranchSeenKey("Farg'ona")).not.toBe("");
  });

  it("dimensions route folds seen branch names before adding orphans", () => {
    const text = src("modules/access/access.route.dimensions.ts");
    expect(text).toMatch(/accessDimensionBranchSeenKey/);
  });

  it("branch dimension counts include name-stored and apostrophe aliases", () => {
    const branch = {
      id: "br-and",
      name: "Andijon",
      code: "001",
      active: true
    } as BranchDto;
    expect(sumBranchLinkCounts(branch, new Map([["Andijon", 27]]))).toBe(27);
    expect(sumBranchLinkCounts(branch, new Map([["001", 2], ["Andijon", 27]]))).toBe(29);
    const fargona = { id: "br-far", name: "Farg'ona", code: "002", active: true } as BranchDto;
    expect(sumBranchLinkCounts(fargona, new Map([["Fargona", 1], ["Farg'ona", 12]]))).toBe(13);
  });

  it("branch dimension users expand catalog aliases without changing stored keys", () => {
    const text = src("modules/access/access.route.dimensions-users.ts");
    expect(text).toMatch(/expandBranchFilterKeys/);
    expect(text).toMatch(/branch_code: \{ in:/);
  });
});

describe("F12 tenant and display contracts", () => {
  it("access history person line is name, login only when name is missing", () => {
    expect(formatAccessHistoryPersonLine("AG1", "Дилшод", "dilshod")).toBe("Дилшод");
    expect(formatAccessHistoryPersonLine("AG1", "  ", "dilshod")).toBe("dilshod");
  });

  it("slot audit user lookup stays inside the tenant", () => {
    const text = src("modules/work-slots/work-slots.query.read.ts");
    expect(text).toMatch(/where: \{ tenant_id: tenantId, id: \{ in: \[\.\.\.userIds\] \} \}/);
  });

  it("local assistant binds tenant context", () => {
    expect(src("modules/assistant/local-assistant.route.ts")).toMatch(/ensureTenantContext/);
  });

  it("F12 modules keep tenant filters on governance tables", () => {
    expect(src("modules/audit-events/audit-events.service.ts")).toMatch(/tenant_id: tenantId/);
    expect(src("modules/security/login-alerts.service.ts")).toMatch(/tenant_id: tenantId/);
    expect(src("modules/notifications/notifications.service.ts")).toMatch(/tenant_id: tenantId/);
  });
});
