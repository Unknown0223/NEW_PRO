import { describe, expect, it } from "vitest";
import {
  MODULE_SHELL_HEADER_BACKLOG,
  MODULE_SHELL_PRIORITY_MIGRATED,
  MODULE_SHELL_SMOKE_MODULES
} from "./module-shell-backlog";

describe("module shell backlog (Stage 3)", () => {
  it("keeps priority migrations and open backlog distinct", () => {
    expect(MODULE_SHELL_PRIORITY_MIGRATED.length).toBeGreaterThan(5);
    expect(MODULE_SHELL_HEADER_BACKLOG.length).toBeGreaterThan(0);
    expect(MODULE_SHELL_SMOKE_MODULES).toContain("Orders");
    expect(MODULE_SHELL_SMOKE_MODULES).toContain("Tabel");
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain("forbidden page (presentation wrapper)");
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain("clients/map page header");
  });

  it("does not overlap migrated headers with open backlog strings", () => {
    for (const migrated of MODULE_SHELL_PRIORITY_MIGRATED) {
      expect(MODULE_SHELL_HEADER_BACKLOG).not.toContain(migrated);
    }
    expect(MODULE_SHELL_HEADER_BACKLOG).toContain(
      "clients/* remaining workspaces (attrs/debt/team/…)"
    );
    expect(MODULE_SHELL_HEADER_BACKLOG).toContain(
      "tabel remaining workspaces (shifts/clearance/…)"
    );
  });
});
