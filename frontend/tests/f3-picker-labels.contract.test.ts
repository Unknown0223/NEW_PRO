import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F3 picker labels hide codes when a name exists", () => {
  it("bank transfer client picker shows name without client code", () => {
    const text = src("components/payments/bank-transfers/bank-transfers-workspace.tsx");
    expect(text).not.toMatch(/code \? `\(\$\{code\}\)`/);
    expect(text).toMatch(/searchText: \[value, c\.name, code, inn\]/);
  });

  it("client card agent line prefers name over code", () => {
    const text = src("components/clients/client-detail-view.tsx");
    expect(text).toMatch(/if \(name\) chunks\.push\(name\)/);
    expect(text).toMatch(/else if \(code\) chunks\.push\(code\)/);
  });

  it("client audit assignment prefers name over code", () => {
    const text = src("lib/client-audit-history.ts");
    expect(text).not.toMatch(/if \(a\.agent_code\) chunks\.push\(a\.agent_code\);\s*if \(a\.agent_name\)/);
  });

  it("merge compare maps channel type and format to names", () => {
    const text = src("components/clients/client-merge-compare-grid.tsx");
    expect(text).toMatch(/mergePreviewFieldText/);
  });

  it("client journals prefer actor name over login", () => {
    expect(src("lib/client-audit-history.ts")).toMatch(/staffPickerDisplayName/);
    expect(src("components/clients/client-detail-view.tsx")).toMatch(/staffPickerDisplayName/);
    expect(src("components/clients/client-profile-hub.tsx")).toMatch(/staffPickerDisplayName/);
    expect(src("components/clients/client-detail-view.tsx")).not.toMatch(
      /font-mono">\{m\.user_login \?\? "—"\}/
    );
  });

  it("visit planner staff picker does not show login under the name", () => {
    const text = src("components/clients/visit-planner/client-visit-planner-workspace.tsx");
    expect(text).not.toMatch(/subtitle: a\.login/);
    expect(text).not.toMatch(/subtitle: e\.login/);
    expect(text).toMatch(/searchText: a\.login/);
    expect(src("components/client-balances/client-balances-bulk-payment-dialog.tsx")).toMatch(
      /tradeDirectionVisibleName/
    );
  });
});
