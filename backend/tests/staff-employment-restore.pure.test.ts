import { describe, expect, it } from "vitest";
import { pickSlotIdToRestore } from "../src/modules/staff/staff.employment-restore.pure";

describe("pickSlotIdToRestore", () => {
  it("restores the last vacant workplace after a mistaken deactivation", () => {
    expect(
      pickSlotIdToRestore({
        openSlotId: null,
        lastEnded: {
          slot_id: 12,
          slot_active: true,
          slot_deleted: false,
          occupied: false
        }
      })
    ).toBe(12);
  });

  it("does not steal a workplace that someone else already occupies", () => {
    expect(
      pickSlotIdToRestore({
        openSlotId: null,
        lastEnded: {
          slot_id: 12,
          slot_active: true,
          slot_deleted: false,
          occupied: true
        }
      })
    ).toBeNull();
  });

  it("skips restore when the person already sits on a workplace", () => {
    expect(
      pickSlotIdToRestore({
        openSlotId: 8,
        lastEnded: {
          slot_id: 12,
          slot_active: true,
          slot_deleted: false,
          occupied: false
        }
      })
    ).toBeNull();
  });
});
