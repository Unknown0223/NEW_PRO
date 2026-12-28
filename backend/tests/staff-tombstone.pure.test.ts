import { describe, expect, it } from "vitest";
import {
  isTombstonedStaffIdentity,
  planTombstoneRepairAction,
  resolveAssigneeCodeForSlotAssign
} from "../src/modules/staff/staff-tombstone.pure";

describe("isTombstonedStaffIdentity", () => {
  it("DEL- code va deleted_ login — tombstone", () => {
    expect(isTombstonedStaffIdentity({ code: "DEL-88", login: "b34552352" })).toBe(true);
    expect(isTombstonedStaffIdentity({ code: "D-ANDIJON-001", login: "deleted_x" })).toBe(true);
    expect(isTombstonedStaffIdentity({ code: "D-ANDIJON-001", login: "dir1" })).toBe(false);
  });
});

describe("resolveAssigneeCodeForSlotAssign", () => {
  it("oddiy hodim — kod o‘zgarmaydi", () => {
    expect(
      resolveAssigneeCodeForSlotAssign({
        assigneeCode: "AG-1",
        assigneeLogin: "ag1",
        slotCode: "D-ANDIJON-001",
        slotCodeOwnedByOtherUser: false
      })
    ).toEqual({ code: "AG-1", revived: false });
  });

  it("tombstone + bo‘sh slot kodi — slot kodiga qayta ochiladi", () => {
    expect(
      resolveAssigneeCodeForSlotAssign({
        assigneeCode: "DEL-88",
        assigneeLogin: "b34552352",
        slotCode: "D-ANDIJON-001",
        slotCodeOwnedByOtherUser: false
      })
    ).toEqual({ code: "D-ANDIJON-001", revived: true });
  });

  it("tombstone lekin slot kodi boshqa userda — rad", () => {
    expect(
      resolveAssigneeCodeForSlotAssign({
        assigneeCode: "DEL-88",
        assigneeLogin: "b34552352",
        slotCode: "D-ANDIJON-001",
        slotCodeOwnedByOtherUser: true
      })
    ).toEqual({ error: "TOMBSTONED_USER" });
  });

  it("tombstone va slot kodi bo‘sh — rad", () => {
    expect(
      resolveAssigneeCodeForSlotAssign({
        assigneeCode: "DEL-1",
        assigneeLogin: "deleted_1",
        slotCode: "  ",
        slotCodeOwnedByOtherUser: false
      })
    ).toEqual({ error: "TOMBSTONED_USER" });
  });
});

describe("planTombstoneRepairAction", () => {
  it("safe — faol DEL- ni tegmaydi (slotdan yechilmasin)", () => {
    expect(
      planTombstoneRepairAction({
        isActive: true,
        isTombstoned: true,
        hasDismissedAt: false,
        mode: "safe"
      })
    ).toBe("skip");
  });

  it("revive / deactivate flaglari", () => {
    expect(
      planTombstoneRepairAction({
        isActive: true,
        isTombstoned: true,
        hasDismissedAt: false,
        mode: "revive-active-tombstones"
      })
    ).toBe("revive");
    expect(
      planTombstoneRepairAction({
        isActive: true,
        isTombstoned: true,
        hasDismissedAt: false,
        mode: "deactivate-active-tombstones"
      })
    ).toBe("deactivate");
  });
});
