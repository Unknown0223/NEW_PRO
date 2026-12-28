import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");
const repoRoot = join(frontendRoot, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

function mobile(rel: string): string {
  return readFileSync(join(repoRoot, "mobile", rel), "utf8");
}

describe("F8 tabel labels hide codes and logins when a name exists", () => {
  it("timesheet cell modal subtitle is role label without login", () => {
    const text = src("components/timesheet/timesheet-cell-modal.tsx");
    expect(text).toMatch(/timesheetRoleLabel/);
    expect(text).not.toMatch(/target\.role\} · \{target\.login/);
  });

  it("timesheet table still shows direction from API display value", () => {
    expect(src("components/timesheet/timesheet-table.tsx")).toMatch(/r\.direction/);
  });

  it("mobile tabel subtitles do not append code or login", () => {
    expect(mobile("lib/features/agent/tabel/agent_tabel_day_sheet.dart")).not.toMatch(
      /\$\{e\.role\} · \$\{e\.code \?\? e\.login\}/
    );
    expect(mobile("lib/features/agent/tabel/agent_tabel_page.dart")).not.toMatch(/return '\$f · \$c'/);
  });

  it("expeditor and supervisor can open /tabel", () => {
    const guard = mobile("lib/routing/role_guard.dart");
    expect(guard).toMatch(/expeditor[\s\S]*'\/tabel'/);
    expect(guard).toMatch(/supervisor[\s\S]*'\/tabel'/);
  });
});
