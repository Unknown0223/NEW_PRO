import { describe, expect, it } from "vitest";
import {
  consignmentWorkplaceDisplayName,
  consignmentWorkplaceMatchesDirection,
  consignmentWorkplaceSearchHaystack,
  consignmentWorkplaceSupervisorId
} from "../src/modules/consignment/consignment-slot-list.pure";

describe("consignment workplace rows", () => {
  it("shows the occupant name when a person is linked", () => {
    expect(
      consignmentWorkplaceDisplayName({
        occupantName: "Jo'rayeva Zulayxo",
        slotLabel: "Andijon 2",
        slotCode: "PMAND002"
      })
    ).toBe("Jo'rayeva Zulayxo");
  });

  it("shows the slot label when the workplace has no linked person", () => {
    expect(
      consignmentWorkplaceDisplayName({
        occupantName: null,
        slotLabel: "Vakant",
        slotCode: "PMAND001"
      })
    ).toBe("Vakant");
  });

  it("falls back to the slot code when neither person nor label exists", () => {
    expect(
      consignmentWorkplaceDisplayName({
        occupantName: "  ",
        slotLabel: null,
        slotCode: "PMNAM008"
      })
    ).toBe("PMNAM008");
  });

  it("takes supervisor from the occupant, then from the slot", () => {
    expect(consignmentWorkplaceSupervisorId(136, 121)).toBe(136);
    expect(consignmentWorkplaceSupervisorId(null, 121)).toBe(121);
    expect(consignmentWorkplaceSupervisorId(null, null)).toBeNull();
  });

  it("matches direction from the slot, or from the occupant when the slot has none", () => {
    expect(consignmentWorkplaceMatchesDirection(1, 2, 1)).toBe(true);
    expect(consignmentWorkplaceMatchesDirection(null, 1, 1)).toBe(true);
    expect(consignmentWorkplaceMatchesDirection(2, 1, 1)).toBe(false);
    expect(consignmentWorkplaceMatchesDirection(null, null, 1)).toBe(true);
    expect(consignmentWorkplaceMatchesDirection(null, null, 1, "POMPI", ["POMPI"])).toBe(true);
  });

  it("keeps slot code in search text without putting it into the display name", () => {
    const hay = consignmentWorkplaceSearchHaystack({
      slotCode: "PMAND008",
      slotLabel: null,
      occupantName: "Nomonov Javoxirbek",
      occupantCode: "A-8",
      occupantLogin: "nomonov"
    });
    expect(hay).toContain("PMAND008");
    expect(hay).toContain("Nomonov Javoxirbek");
  });
});
