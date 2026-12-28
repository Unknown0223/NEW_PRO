import { describe, expect, it } from "vitest";
import { CLIENT_BALANCES_DS_STATUS } from "./data-surfaces-backlog";
import { MODULE_SHELL_PRIORITY_MIGRATED } from "./module-shell-backlog";

describe("Client Balances DS migration", () => {
  it("marks workspace chrome as migrated with DataTableSurface", () => {
    expect(CLIENT_BALANCES_DS_STATUS).toMatch(/PageHeader/);
    expect(CLIENT_BALANCES_DS_STATUS).toMatch(/DataTableSurface/);
    expect(CLIENT_BALANCES_DS_STATUS).not.toMatch(/deferred/i);
  });

  it("records balances chrome on the shell migrated list", () => {
    expect(MODULE_SHELL_PRIORITY_MIGRATED).toContain(
      "clients/balances PageHeader + DataTableSurface chrome"
    );
  });
});
