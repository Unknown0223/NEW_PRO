import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";
import { APPROVER_CONFIG_MANAGE_ROLES } from "../src/modules/plans/plans.approvers.roles";
import { collectForeignProposalRowIds } from "../src/modules/plans/proposals/proposals.rows-tenant";

const src = (rel: string) => readFileSync(join(__dirname, "../src", rel), "utf8");

describe("F10 plans RBAC matchRule", () => {
  it("PUT approvers requires nastroyka update", () => {
    const rule = matchRule("PUT", "/api/:slug/plans/approvers");
    expect(rule?.anyOf).toContain("plans.nastroyka_utverzhdayushchih.update");
  });

  it("GET daily-kpi and setup stay on their view keys", () => {
    expect(matchRule("GET", "/api/:slug/plans/daily-kpi")?.anyOf).toContain(
      "reports.dnevnye_kpi_plany.view"
    );
    expect(matchRule("GET", "/api/:slug/plans/setup")?.anyOf).toContain("plans.ustanovka_planov.view");
    expect(matchRule("GET", "/api/:slug/plans/proposals")?.anyOf).toContain("plans.taklifiy_reja.view");
  });
});

describe("F10 plans handler and tenant contracts", () => {
  it("approver save roles include commercial_director from plansFull", () => {
    expect(APPROVER_CONFIG_MANAGE_ROLES).toContain("commercial_director");
    expect(APPROVER_CONFIG_MANAGE_ROLES).toContain("admin");
    expect(src("modules/plans/plans.route.ts")).toMatch(/APPROVER_CONFIG_MANAGE_ROLES/);
  });

  it("plans and proposal routes still bind tenant context", () => {
    expect(src("modules/plans/plans.route.ts")).toMatch(/ensureTenantContext/);
    expect(src("modules/plans/proposals/proposals.routes.ts")).toMatch(/ensureTenantContext/);
  });

  it("proposal save rejects user or KPI ids outside the tenant", () => {
    expect(
      collectForeignProposalRowIds(
        [{ user_id: 1, kpi_group_id: 10, work_slot_id: 100 }],
        { userIds: new Set([1]), kpiGroupIds: new Set([10]), workSlotIds: new Set([100]) }
      )
    ).toEqual([]);
    expect(
      collectForeignProposalRowIds(
        [{ user_id: 2, kpi_group_id: 10, work_slot_id: null }],
        { userIds: new Set([1]), kpiGroupIds: new Set([10]), workSlotIds: new Set() }
      )
    ).toEqual(["user:2"]);
    expect(
      collectForeignProposalRowIds(
        [{ user_id: 1, kpi_group_id: 99, work_slot_id: 7 }],
        { userIds: new Set([1]), kpiGroupIds: new Set([10]), workSlotIds: new Set([100]) }
      )
    ).toEqual(["kpi:99", "slot:7"]);
  });
});
