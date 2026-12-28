import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";
import { tabelAbsenceScopeUserId } from "../src/modules/tabel/tabel-absence-scope.pure";

const src = (rel: string) => readFileSync(join(__dirname, "../src", rel), "utf8");

describe("F8 tabel RBAC matchRule", () => {
  it("absence approve/reject on :action requires approve, not create", () => {
    const rule = matchRule("POST", "/api/:slug/tabel/absence-requests/:id/:action");
    expect(rule?.anyOf).toContain("tabel.zayavki.approve");
    expect(rule?.anyOf).not.toContain("tabel.zayavki.create");
  });

  it("timesheet filters allow F8 page keys besides staff.tabel.view", () => {
    const rule = matchRule("GET", "/api/:slug/timesheet/filters");
    expect(rule?.anyOf).toContain("staff.tabel.view");
    expect(rule?.anyOf).toContain("tabel.otmetki.view");
    expect(rule?.anyOf).toContain("staff.rabochie_dni.view");
    expect(rule?.anyOf).toContain("tabel.zayavki.view");
    expect(rule?.anyOf).toContain("tabel.smeny.view");
    expect(rule?.anyOf).toContain("staff.tabel_normativ.view");
    expect(rule?.anyOf).toContain("settings.tabel_pravila.view");
  });

  it("kiosk-team requires assign, not own punch view", () => {
    const rule = matchRule("GET", "/api/:slug/mobile/attendance/kiosk-team");
    expect(rule?.anyOf).toEqual(["tabel.ustroystva.assign"]);
  });

  it("device confirm is update/assign, not create", () => {
    const rule = matchRule("POST", "/api/:slug/tabel/devices/:id/confirm");
    expect(rule?.anyOf).toContain("tabel.ustroystva.update");
    expect(rule?.anyOf).not.toContain("tabel.ustroystva.create");
  });
});

describe("F8 tenant plugin office-link", () => {
  it("does not treat attendance as a tenant slug", () => {
    const plugin = src("plugins/tenant.plugin.ts");
    expect(plugin).toMatch(/seg === "attendance"/);
    expect(plugin).toMatch(/path\.startsWith\("\/api\/attendance\/"\)/);
  });
});

describe("W0-1 JWT-less attendance tenant audit", () => {
  it("keeps device-ingest without JWT or ensureTenantContext", () => {
    const mobile = src("modules/tabel/tabel.route.mobile.ts");
    const ingest = mobile.slice(mobile.indexOf('"/api/:slug/mobile/attendance/device-ingest"'));
    const ingestBlock = ingest.slice(0, ingest.indexOf("device-link-request"));
    expect(ingestBlock).not.toMatch(/jwtAccessVerify/);
    expect(ingestBlock).not.toMatch(/ensureTenantContext/);
    expect(ingestBlock).toMatch(/request\.tenant/);
  });

  it("audit-route-tenant skips the three documented JWT-less attendance paths", () => {
    const out = execFileSync("node", ["scripts/audit-route-tenant-context.mjs"], {
      cwd: join(__dirname, ".."),
      encoding: "utf8"
    });
    expect(out).toMatch(/OK src\/modules\/tabel\/tabel.route.mobile.ts/);
    expect(out).not.toMatch(/FAIL src\/modules\/tabel\/tabel.route.mobile.ts/);
  });
});

describe("F8 LBL-14 source labels", () => {
  it("timesheet direction uses catalog display helper", () => {
    const text = src("modules/timesheet/timesheet.service.ts");
    expect(text).toMatch(/tradeDirectionDisplayFromRef/);
    expect(text).not.toMatch(/u\.trade_direction\?\.trim\(\)\s*\|\|/);
  });

  it("history actors store name without login parentheses", () => {
    expect(src("modules/timesheet/timesheet.route.norm.ts")).not.toMatch(/\$\{name\} \(\$\{login\}\)/);
    expect(src("modules/timesheet/timesheet.route.norm.ts")).not.toMatch(/\$\{role\} \(\$\{login\}\)/);
    expect(src("modules/tabel/tabel.route.hub.ts")).not.toMatch(/\$\{role\} \(\$\{login\}\)/);
    expect(src("modules/tabel/tabel.route.ts")).not.toMatch(/\$\{role\} \(\$\{login\}\)/);
  });
});

describe("F8 absence list scope", () => {
  it("keeps team list when actor can approve", () => {
    expect(tabelAbsenceScopeUserId({ actorId: 7, requestedUserId: 3, canSeeTeam: true })).toBe(3);
    expect(tabelAbsenceScopeUserId({ actorId: 7, canSeeTeam: true })).toBeUndefined();
  });

  it("pins field staff to self", () => {
    expect(tabelAbsenceScopeUserId({ actorId: 7, requestedUserId: 3, canSeeTeam: false })).toBe(7);
  });
});
