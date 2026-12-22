import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");
const repoRoot = join(frontendRoot, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

function backend(rel: string): string {
  return readFileSync(join(repoRoot, "backend", "src", rel), "utf8");
}

describe("F10 plans and KPI labels hide codes when a name exists", () => {
  it("taklifiy row drawer subtitle does not start with employee code", () => {
    const text = src("components/plans/taklifiy-reja/components/row-drawer.tsx");
    expect(text).not.toMatch(/subtitle=\{`\$\{e\.code\}/);
    expect(text).toMatch(/e\.branch/);
    expect(text).toMatch(/e\.supervisor/);
  });

  it("taklifiy matrix subtitle shows supervisor without employee code", () => {
    const text = src("components/plans/taklifiy-reja/components/matrix-table.tsx");
    expect(text).not.toMatch(/\{r\.employee\.code\} · \{r\.employee\.supervisor\}/);
    expect(text).toMatch(/\{r\.employee\.supervisor\}/);
  });

  it("draft and outcome matrices do not print agent code beside the name", () => {
    const draft = src("components/plans/taklifiy-reja/components/draft-matrix.tsx");
    const outcome = src("components/plans/taklifiy-reja/components/outcome-matrix.tsx");
    expect(draft).not.toMatch(/ml-1\.5[\s\S]{0,80}\{agent\.code\}/);
    expect(outcome).not.toMatch(/ml-1\.5[\s\S]{0,80}\{agent\.code\}/);
    expect(draft).toMatch(/agent\.name/);
    expect(outcome).toMatch(/agent\.name/);
  });

  it("daily KPI group header shows name without (code)", () => {
    const text = src("components/plans/daily-kpi/daily-kpi-day-table.tsx");
    expect(text).not.toMatch(/\(\{g\.code\}\)/);
    expect(text).toMatch(/\{g\.name\}/);
    expect(text).toMatch(/Smart код/);
  });

  it("excluded draft chips use KPI group name, not numeric id", () => {
    const text = src("components/plans/taklifiy-reja/components/drafts-panel.tsx");
    expect(text).not.toMatch(/KPI \{r\.kpiGroupId\}/);
    expect(text).toMatch(/kpiLabel/);
  });

  it("daily KPI and taklifiy context map branch through catalog names", () => {
    expect(backend("modules/plans/plans.daily-kpi.service.ts")).toMatch(/plansBranchLabel/);
    expect(backend("modules/plans/plans.daily-kpi.day-matrix.ts")).toMatch(/plansBranchLabel/);
    expect(backend("modules/plans/proposals/proposals.context.ts")).toMatch(/plansBranchLabel/);
    expect(backend("modules/plans/plans.branch-display.ts")).toMatch(/branchVisibleName/);
  });
});
