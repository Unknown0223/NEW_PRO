import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("F13 ops docs and deploy guards", () => {
  it("BACKUP_AND_DR describes Hetzner dump restore and daily RPO", () => {
    const src = read("docs/BACKUP_AND_DR.md");
    expect(src).toMatch(/daily_\*\.dump/);
    expect(src).toMatch(/restore-pg\.sh/);
    expect(src).toMatch(/BACKUP_KEEP_DAYS/);
    expect(src).not.toMatch(/\*\*RPO\*\*.*1 soat/);
    expect(src).toMatch(/EMERGENCY_BALLAST/);
  });

  it("production rollback restores Hetzner dumps, not only local sql.gz", () => {
    const src = read("docs/PRODUCTION_DEPLOY_CHECKLIST.md");
    expect(src).toMatch(/restore-pg\.sh/);
    expect(src).toMatch(/daily_/);
  });

  it("DR drill CI fails when the drill script fails", () => {
    const yml = read(".github/workflows/dr-drill.yml");
    expect(yml).toMatch(/bash backend\/scripts\/dr-drill\.sh/);
    expect(yml).not.toMatch(/\|\| echo/);
  });

  it("DR drill accepts custom-format dumps as well as sql.gz", () => {
    const sh = read("backend/scripts/dr-drill.sh");
    expect(sh).toMatch(/daily_\*\.dump|\*\.dump/);
    expect(sh).toMatch(/pg_restore/);
    const ps1 = read("backend/scripts/dr-drill.ps1");
    expect(ps1).toMatch(/\*\.dump/);
    expect(ps1).toMatch(/PGDMP/);
  });

  it("mobile APK upload requires an explicit admin password", () => {
    const src = read("scripts/railway/upload-mobile-apk-prod.ps1");
    expect(src).toMatch(/\[string\]\$AdminPassword = ""/);
    expect(src).toMatch(/if \(-not \$AdminPassword\)/);
    expect(src).toMatch(/throw "AdminPassword berilmagan"/);
  });
});
