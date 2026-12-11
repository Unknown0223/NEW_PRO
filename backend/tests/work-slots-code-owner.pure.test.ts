import { describe, expect, it } from "vitest";
import {
  assertSlotCodeOwnerNotUsurped,
  planSlotOwnerRestores
} from "../src/modules/work-slots/work-slots-code-owner.pure";

describe("work-slots-code-owner", () => {
  it("blocks assigning empty-code user over PMFAR003 owner", () => {
    expect(() =>
      assertSlotCodeOwnerNotUsurped({
        slotCode: "PMFAR003",
        currentUserCode: "PMFAR003",
        newUserCode: null
      })
    ).toThrow("SLOT_CODE_OWNER_CONFLICT");
  });

  it("allows restoring code owner onto usurped slot", () => {
    expect(() =>
      assertSlotCodeOwnerNotUsurped({
        slotCode: "PMFAR003",
        currentUserCode: null,
        newUserCode: "PMFAR003"
      })
    ).not.toThrow();
  });

  it("allows force override", () => {
    expect(() =>
      assertSlotCodeOwnerNotUsurped({
        slotCode: "PMFAR003",
        currentUserCode: "PMFAR003",
        newUserCode: "",
        force: true
      })
    ).not.toThrow();
  });

  it("blocks codesiz assign onto vacant slot when code owner exists", () => {
    expect(() =>
      assertSlotCodeOwnerNotUsurped({
        slotCode: "PMFAR003",
        currentUserCode: null,
        newUserCode: null,
        codeOwnerExists: true
      })
    ).toThrow("SLOT_CODE_OWNER_CONFLICT");
  });

  it("plans restores for Sultonov-style mismatches and empty owner slots", () => {
    const plan = planSlotOwnerRestores([
      {
        slotId: 76,
        slotCode: "PMFAR003",
        linkedUserId: 96,
        linkedUserCode: null,
        ownerUserId: 32
      },
      {
        slotId: 9,
        slotCode: "PMAND009",
        linkedUserId: null,
        linkedUserCode: null,
        ownerUserId: 132
      },
      {
        slotId: 1,
        slotCode: "PMAND002",
        linkedUserId: 5,
        linkedUserCode: "PMAND002",
        ownerUserId: 5
      }
    ]);
    expect(plan).toEqual([
      { slotId: 76, restoreUserId: 32, dropUserId: 96 },
      { slotId: 9, restoreUserId: 132, dropUserId: null }
    ]);
  });
});
