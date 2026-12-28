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

describe("F9 payroll and bonus labels hide codes when a name exists", () => {
  it("advance, cashier, record and pay subtitles do not append staff code", () => {
    expect(src("components/payroll/payroll-advance-approvals-workspace.tsx")).not.toMatch(
      /roleLabel\(r\.role\)\}\{r\.code \? ` · \$\{r\.code\}`/
    );
    expect(src("components/payroll/payroll-advances-workspace.tsx")).not.toMatch(/r\.code \? ` · \$\{r\.code\}`/);
    expect(src("components/payroll/payroll-cashier-queue-workspace.tsx")).not.toMatch(
      /roleLabel\(r\.role\)\}\{r\.code \? ` · \$\{r\.code\}`/
    );
    expect(src("components/payroll/payroll-record-dialog.tsx")).not.toMatch(/d\.user\.code \? ` · \$\{d\.user\.code\}`/);
    expect(src("components/payroll/payroll-pay-dialog.tsx")).not.toMatch(/row\.code \? ` · \$\{row\.code\}`/);
  });

  it("scheme rule picker shows name without (code)", () => {
    const text = src("components/payroll/schemes/scheme-overrides.tsx");
    expect(text).not.toMatch(/\{r\.name\} \(\{r\.code\}\)/);
    expect(text).toMatch(/\{r\.name\}/);
  });

  it("scheme list and coverage show branch names, not stored keys", () => {
    const ws = src("components/payroll/payroll-schemes-workspace.tsx");
    expect(ws).not.toMatch(/s\.branches\.join\(", "\)/);
    expect(ws).toMatch(/branchLabels/);
    expect(ws).toMatch(/branchVisibleName/);
  });

  it("employee config list maps branch and direction through catalog names", () => {
    const api = backend("modules/payroll/payroll.configs.service.ts");
    const display = backend("modules/payroll/payroll.display.ts");
    expect(api).toMatch(/loadPayrollPersonLabels/);
    expect(display).toMatch(/branchVisibleName/);
    expect(display).toMatch(/tradeDirectionDisplayFromRef/);
  });

  it("KPI grid maps branch and direction through catalog names", () => {
    const api = backend("modules/payroll/payroll.grid-kpi.ts");
    expect(api).toMatch(/loadPayrollPersonLabels/);
    expect(api).toMatch(/labels\.branch/);
    expect(api).toMatch(/labels\.direction/);
  });

  it("payroll records list still uses branch and direction names", () => {
    const api = backend("modules/payroll/payroll.records.list.ts");
    expect(api).toMatch(/branchVisibleName\(r\.branch/);
    expect(api).toMatch(/directionName\.get/);
  });
});
