/**
 * Checkpoint for 2026-12-02/03 DS strangler burn-down.
 * Resume tomorrow from MODULE_SHELL_HEADER_BACKLOG + Flutter theme backlog.
 */
import { describe, expect, it } from "vitest";
import {
  CLIENT_BALANCES_DS_STATUS,
  PIVOT_SAVED_CHROME_BACKLOG,
  PIVOT_SAVED_CHROME_MIGRATED
} from "./data-surfaces-backlog";
import {
  MODULE_SHELL_HEADER_BACKLOG,
  MODULE_SHELL_PRIORITY_MIGRATED,
  STAGE5_GATE
} from "./module-shell-backlog";

describe("DS Stage 5 checkpoint (2026-12-03)", () => {
  it("clears pivot saved-chrome backlog at 18 migrated paths", () => {
    expect(PIVOT_SAVED_CHROME_MIGRATED).toHaveLength(18);
    expect(PIVOT_SAVED_CHROME_BACKLOG).toEqual([]);
    expect(new Set(PIVOT_SAVED_CHROME_MIGRATED).size).toBe(18);
    expect(PIVOT_SAVED_CHROME_MIGRATED).toEqual(
      expect.arrayContaining([
        "reports/cash-transactions/cash-transactions-pivot-saved-chrome.tsx",
        "reports/plan-agents/plan-agents-pivot-saved-chrome.tsx",
        "reports/user-access/user-access-pivot-saved-chrome.tsx",
        "reports/universal-discounts/universal-discounts-pivot-saved-chrome.tsx",
        "reports/equipment-pivot/equipment-pivot-saved-chrome.tsx",
        "reports/rfm/rfm-pivot-saved-chrome.tsx"
      ])
    );
  });

  it("records today's PageHeader samples as migrated", () => {
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toEqual(
      expect.arrayContaining([
        "clients/group-processing territory header",
        "clients/group-processing ops header",
        "tabel/analytics workspace header",
        "assistant/workspace header",
        "plans/taklifiy-reja shell header",
        "payroll/kit PayrollPageTitle",
        "stock/transfer-amaliyot workspace header"
      ])
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED.length).toBeGreaterThanOrEqual(24);
  });

  it("keeps remaining shell work explicit for resume", () => {
    expect(MODULE_SHELL_HEADER_BACKLOG).toEqual([
      "clients/* remaining workspaces (attrs/debt/team/…)",
      "stock/* remaining",
      "reports/* non-stub page chrome",
      "tabel remaining workspaces (shifts/clearance/…)"
    ]);
    expect(CLIENT_BALANCES_DS_STATUS).toContain("deferred");
  });

  it("keeps Stage 5 gate commands discoverable", () => {
    expect(STAGE5_GATE.hardcodeAudit).toBe("npm run audit:salec-hardcode");
    expect(STAGE5_GATE.allowlist).toBe("scripts/legacy-salec-color-hardcode.txt");
    expect(STAGE5_GATE.axeSmoke).toBe("frontend/e2e/a11y-smoke.spec.ts");
    expect(STAGE5_GATE.auditDoc).toContain("salec-ds-stage5-audit.md");
  });
});
