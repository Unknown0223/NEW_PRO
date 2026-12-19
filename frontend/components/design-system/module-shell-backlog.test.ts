import { describe, expect, it } from "vitest";
import {
  MODULE_SHELL_HEADER_BACKLOG,
  MODULE_SHELL_PRIORITY_MIGRATED,
  MODULE_SHELL_SMOKE_MODULES
} from "./module-shell-backlog";

describe("module shell backlog (Stage 3)", () => {
  it("keeps priority migrations and open backlog distinct", () => {
    expect(MODULE_SHELL_PRIORITY_MIGRATED.length).toBeGreaterThan(5);
    expect(MODULE_SHELL_HEADER_BACKLOG).toEqual([]);
    expect(MODULE_SHELL_SMOKE_MODULES).toContain("Orders");
    expect(MODULE_SHELL_SMOKE_MODULES).toContain("Tabel");
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain("forbidden page (presentation wrapper)");
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain("clients/map page header");
  });

  it("does not overlap migrated headers with open backlog strings", () => {
    for (const migrated of MODULE_SHELL_PRIORITY_MIGRATED) {
      expect(MODULE_SHELL_HEADER_BACKLOG).not.toContain(migrated);
    }
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "clients/group-processing attrs header"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "stock/transfers journal page header"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "tabel/clearance workspace header"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "reports/virtual-pivot shared PageHeader (19 workspaces)"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "clients/balance-detail + merge-compare + audit-snapshot chrome"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "clients/visit-planner shell header"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "reports/pivot toolbar strip → PivotToolbar (4 + builder)"
    );
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "reports/pivot filter chrome → PivotFilterPanel (FlatReport + dataset + WDR + FILTER_PANEL)"
    );
    expect(MODULE_SHELL_HEADER_BACKLOG).not.toContain(
      "reports pivot filter chrome (dataset filters beyond toolbar)"
    );
    expect(MODULE_SHELL_HEADER_BACKLOG).not.toContain(
      "clients balance-detail / merge-compare / audit-snapshot chrome"
    );
  });
});

