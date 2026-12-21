import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { staffTenantMatchesBot } from "./staff-tenant.pure.js";

describe("bot staff tenant guard", () => {
  it("accepts the configured bot tenant slug only", () => {
    expect(staffTenantMatchesBot("aksit", "aksit")).toBe(true);
    expect(staffTenantMatchesBot(" Aksit ", "aksit")).toBe(true);
    expect(staffTenantMatchesBot("test1", "aksit")).toBe(false);
    expect(staffTenantMatchesBot("", "aksit")).toBe(false);
    expect(staffTenantMatchesBot(null, "aksit")).toBe(false);
  });

  it("local findStaff stays on the requested slug", () => {
    const src = readFileSync(join(__dirname, "salec.ts"), "utf8");
    expect(src).toMatch(/WHERE t\.slug = \$2 AND/);
    expect(src).not.toMatch(/if \(scoped\.rows\[0\]\) return scoped\.rows\[0\];\s*const any = await db\.query/s);
  });

  it("intake delete is tenant-scoped", () => {
    const db = readFileSync(join(__dirname, "db.ts"), "utf8");
    const menu = readFileSync(join(__dirname, "handlers-menu.ts"), "utf8");
    expect(db).toMatch(/DELETE FROM client_intake\.bot_clients WHERE tenant_id = \$1 AND id = ANY/);
    expect(menu).toMatch(/deleteClientsByIds\(\s*databaseUrl,\s*user\.tenant_id/s);
  });
});
