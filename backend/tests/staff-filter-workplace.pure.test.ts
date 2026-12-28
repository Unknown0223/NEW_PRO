import { describe, expect, it } from "vitest";
import type { FilterOptionsScope } from "../src/modules/access/access-filter-options-scope";
import {
  activeWorkplaceUserWhere,
  staffWhereForFilterOptions
} from "../src/modules/access/access-filter-options-scope";

const openScope = {
  unrestricted: true,
  actor: { userId: null, role: "admin" },
  warehouseIds: null,
  cashDeskIds: null,
  territoryTerms: null,
  boundStaffIds: null
} as FilterOptionsScope;

describe("staffWhereForFilterOptions workplace", () => {
  it("agent filtri faol ish o‘rnini talab qiladi", () => {
    expect(staffWhereForFilterOptions(1, openScope, "agent")).toMatchObject({
      tenant_id: 1,
      is_active: true,
      role: "agent",
      ...activeWorkplaceUserWhere()
    });
  });

  it("supervisor filtriga ish o‘rni sharti qo‘shilmaydi", () => {
    const where = staffWhereForFilterOptions(1, openScope, "supervisor");
    expect(where).toMatchObject({ role: "supervisor", is_active: true });
    expect(where).not.toHaveProperty("slot_user_links");
  });

  it("aralash rolda faqat agentga ish o‘rni sharti tushadi", () => {
    const where = staffWhereForFilterOptions(1, openScope, ["agent", "supervisor"]);
    expect(where.OR).toEqual([
      { role: "supervisor" },
      { role: "agent", ...activeWorkplaceUserWhere() }
    ]);
  });
});
