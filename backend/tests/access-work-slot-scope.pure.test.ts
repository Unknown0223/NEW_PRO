import { describe, expect, it } from "vitest";
import { buildWorkSlotScopeWhere } from "../src/modules/access/access-work-slot-scope";

describe("buildWorkSlotScopeWhere — eng kichik chegara", () => {
  it("hech narsa biriktirilmagan → bo‘sh", () => {
    expect(
      buildWorkSlotScopeWhere({ boundStaffIds: [], branchCodes: [], warehouseIds: [] })
    ).toEqual({ id: { in: [] } });
  });

  it("faqat hodimlar — faol user_links", () => {
    expect(
      buildWorkSlotScopeWhere({
        boundStaffIds: [39, 40],
        branchCodes: [],
        warehouseIds: []
      })
    ).toEqual({
      user_links: { some: { ended_at: null, user_id: { in: [39, 40] } } }
    });
  });

  it("faqat ombor — geo", () => {
    expect(
      buildWorkSlotScopeWhere({
        boundStaffIds: [],
        branchCodes: [],
        warehouseIds: [4, 7]
      })
    ).toEqual({
      OR: [{ warehouse_id: { in: [4, 7] } }, { warehouse_ids: { hasSome: [4, 7] } }]
    });
  });

  it("Nomonjon: hodim ∩ (Xorazm|004 ∪ ombor) — begona filial slotlari yo‘q", () => {
    const where = buildWorkSlotScopeWhere({
      boundStaffIds: [39, 40, 41, 42, 27, 28, 29, 30, 102],
      branchCodes: ["Xorazm", "004"],
      warehouseIds: [7, 4]
    });
    expect(where).toEqual({
      AND: [
        {
          user_links: {
            some: { ended_at: null, user_id: { in: [39, 40, 41, 42, 27, 28, 29, 30, 102] } }
          }
        },
        {
          OR: [
            { branch_code: { in: ["Xorazm", "004"] } },
            { branch_codes: { hasSome: ["Xorazm", "004"] } },
            { warehouse_id: { in: [7, 4] } },
            { warehouse_ids: { hasSome: [7, 4] } }
          ]
        }
      ]
    });
  });
});
