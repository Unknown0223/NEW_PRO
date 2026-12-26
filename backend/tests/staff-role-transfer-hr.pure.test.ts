import { describe, expect, it } from "vitest";
import {
  TENANT_USER_ROLE_KEYS_FOR_DEFAULT_COMPOSITION,
  isOperatorLikeWebRole,
  isWebPanelStaffRole
} from "../src/lib/tenant-user-roles";
import { operatorLikeRoleEnum } from "../src/modules/staff/staff.route.schemas.parsers";
import { buildStructuredPermissionCatalog } from "../src/modules/access/permission-model";
import { ROLE_DEFAULT_RU_NAMES } from "../src/modules/access/rbac.roles";
import { buildRoleDefaultKeys } from "../src/modules/access/role-permission-presets";
import { matchRule } from "../src/modules/access/route-permission-guard";
import { isPositionCatalogRole } from "../src/modules/staff/position-catalog.roles";
import { SLOT_TYPE_CODE_PREFIX, WORK_SLOT_TYPES } from "../src/modules/work-slots/work-slots.constants";

describe("HR roli va rol o'tkazish ruxsatlari", () => {
  it("hr — ofis (operator-like) veb roli: yaratish/ro'yxat/ish o'rni buxgalter kabi", () => {
    expect(isWebPanelStaffRole("hr")).toBe(true);
    expect(isOperatorLikeWebRole("hr")).toBe(true);
    expect(operatorLikeRoleEnum.safeParse("hr").success).toBe(true);
    expect(TENANT_USER_ROLE_KEYS_FOR_DEFAULT_COMPOSITION).toContain("hr");
    expect(WORK_SLOT_TYPES as readonly string[]).toContain("hr");
    expect(SLOT_TYPE_CODE_PREFIX.hr).toBeTruthy();
    expect(ROLE_DEFAULT_RU_NAMES.hr).toBeTruthy();
    expect(isPositionCatalogRole("hr")).toBe(true);
  });

  it("katalogda staff.perevody va staff.perevody_nastroyki bor", () => {
    const keys = buildStructuredPermissionCatalog().map((e) => e.key);
    for (const k of [
      "staff.perevody.view",
      "staff.perevody.create",
      "staff.perevody.update",
      "staff.perevody.approve",
      "staff.perevody_nastroyki.view",
      "staff.perevody_nastroyki.update"
    ]) {
      expect(keys).toContain(k);
    }
  });

  it("hr preseti so'rov yozadi, lekin tasdiqlay olmaydi", () => {
    const keys = buildRoleDefaultKeys("hr");
    expect(keys).toEqual(
      expect.arrayContaining([
        "staff.sotrudniki.view",
        "staff.perevody.view",
        "staff.perevody.create",
        "staff.perevody.update",
        "staff.perevody_nastroyki.view"
      ])
    );
    expect(keys).not.toContain("staff.perevody.approve");
    expect(keys).not.toContain("staff.perevody_nastroyki.update");
  });

  it("rahbar rollar default tasdiqlay oladi", () => {
    for (const role of ["director", "regional_manager", "supervisor", "manager"]) {
      expect(buildRoleDefaultKeys(role)).toContain("staff.perevody.approve");
    }
  });

  it("route guard staff-transfers yo'llarini to'g'ri kalitlarga bog'laydi", () => {
    expect(matchRule("POST", "/api/:slug/staff-transfers")?.anyOf).toEqual(["staff.perevody.create"]);
    expect(matchRule("POST", "/api/:slug/staff-transfers/preview")?.anyOf).toEqual(["staff.perevody.create"]);
    expect(matchRule("POST", "/api/:slug/staff-transfers/:id/cancel")?.anyOf).toEqual(["staff.perevody.update"]);
    expect(matchRule("POST", "/api/:slug/staff-transfers/:id/resubmit")?.anyOf).toEqual(["staff.perevody.update"]);
    expect(matchRule("POST", "/api/:slug/staff-transfers/:id/approve")?.anyOf).toEqual(["staff.perevody.approve"]);
    expect(matchRule("POST", "/api/:slug/staff-transfers/:id/return")?.anyOf).toEqual(["staff.perevody.approve"]);
    expect(matchRule("GET", "/api/:slug/staff-transfers")?.anyOf).toEqual(
      expect.arrayContaining(["staff.perevody.view", "staff.perevody.approve"])
    );
    expect(matchRule("GET", "/api/:slug/settings/staff-transfers")?.anyOf).toEqual(
      expect.arrayContaining(["staff.perevody_nastroyki.view", "staff.perevody_nastroyki.update"])
    );
    expect(matchRule("PUT", "/api/:slug/settings/staff-transfers")?.anyOf).toEqual(["staff.perevody_nastroyki.update"]);
  });
});
