import { describe, expect, it } from "vitest";
import {
  isRosterStaffCode,
  isSalesDocImportStaffCode,
  isTombstonedStaffIdentity,
  pickExistingStaffUserId,
  planBranchStaffKeeperScore,
  planBranchStaffMerges,
  planOrphanBranchSlotCodes
} from "../scripts/lib/salesdoc-branch-staff-dedupe.pure";

describe("salesdoc-branch-staff-dedupe", () => {
  it("recognizes roster vs SalesDoc import codes", () => {
    expect(isRosterStaffCode("PMAND009")).toBe(true);
    expect(isRosterStaffCode("ANDEX001")).toBe(true);
    expect(isRosterStaffCode("NAMSV001")).toBe(true);
    expect(isRosterStaffCode("QQEX003")).toBe(true);
    expect(isRosterStaffCode("PMQQ001")).toBe(true);
    expect(isSalesDocImportStaffCode("SD-And-ag-d0_14")).toBe(true);
    expect(isSalesDocImportStaffCode("SDU-d0_88")).toBe(true);
    expect(isSalesDocImportStaffCode("PMAND009")).toBe(false);
  });

  it("prefers roster code over SD duplicate even when SD has more orders", () => {
    const scoreRoster = planBranchStaffKeeperScore({
      code: "PMAND009",
      isActive: true,
      orders: 9,
      clients: 52
    });
    const scoreSd = planBranchStaffKeeperScore({
      code: "SD-And-ag-d0_14",
      isActive: true,
      orders: 208,
      clients: 200
    });
    expect(scoreRoster).toBeGreaterThan(scoreSd);
  });

  it("among two import codes keeps the one with process (orders/clients)", () => {
    const plan = planBranchStaffMerges([
      { id: 1, name: "Usmonov Raxmatullo", code: "SD-And-ag-d0_14", isActive: true, orders: 208, clients: 200 },
      { id: 2, name: "Usmonov Raxmatullo", code: "SDU-d0_88", isActive: true, orders: 1, clients: 0 }
    ]);
    expect(plan).toEqual([{ keepId: 1, dropIds: [2] }]);
  });

  it("merges SD into roster keeper for same person", () => {
    const plan = planBranchStaffMerges([
      { id: 132, name: "Usmonov Raxmatullo", code: "PMAND009", isActive: true, orders: 9, clients: 52 },
      { id: 150, name: "Usmonov Raxmatullo", code: "SD-And-ag-d0_14", isActive: true, orders: 208, clients: 200 }
    ]);
    expect(plan).toEqual([{ keepId: 132, dropIds: [150] }]);
  });

  it("plans orphan SD/ANEX slots for deactivation when roster slot exists", () => {
    const drop = planOrphanBranchSlotCodes(
      [
        { slot_code: "PMAND009", label: "Usmonov Raxmatullo" },
        { slot_code: "SD-And-ag-d0_14", label: "Usmonov Raxmatullo" },
        { slot_code: "ANDEX001", label: "G'ulomov Xayotbek" },
        { slot_code: "ANEX001", label: "" },
        { slot_code: "SDU-d0_77", label: "G'ulomov Xayotbek" },
        { slot_code: "A-ANDIJON-001", label: "" }
      ],
      new Set(["PMAND009", "ANDEX001", "ANDSV001"])
    );
    expect(drop.sort()).toEqual(
      ["A-ANDIJON-001", "ANEX001", "SD-And-ag-d0_14", "SDU-d0_77"].sort()
    );
  });

  it("reuses roster user instead of creating SD duplicate", () => {
    expect(
      pickExistingStaffUserId(
        { name: "Usmonov Raxmatullo", role: "agent" },
        [
          { id: 150, name: "Usmonov Raxmatullo", role: "agent", code: "SD-And-ag-d0_14" },
          { id: 132, name: "Usmonov Raxmatullo", role: "agent", code: "PMAND009" }
        ]
      )
    ).toBe(132);
  });

  it("does not reuse DEL-/deleted_ tombstone identities", () => {
    expect(isTombstonedStaffIdentity({ code: "DEL-22", login: "deleted_nam_22" })).toBe(true);
    expect(
      pickExistingStaffUserId(
        { name: "Исмоилов Икбол", role: "agent" },
        [
          { id: 22, name: "Исмоилов Икбол", role: "agent", code: "DEL-22" },
          { id: 201, name: "Исмоилов Икбол", role: "agent", code: "SD-Nam-ag-d0_22" }
        ]
      )
    ).toBe(201);
    expect(
      pickExistingStaffUserId(
        { name: "Исмоилов Икбол", role: "agent" },
        [{ id: 22, name: "Исмоилов Икбол", role: "agent", code: "DEL-22" }]
      )
    ).toBeNull();
  });

  it("merges duplicated surname token into roster keeper", () => {
    const plan = planBranchStaffMerges([
      {
        id: 20,
        name: "Xojiyev Xojiyev Akram",
        code: "PMNAM006",
        isActive: true,
        orders: 0,
        clients: 267
      },
      {
        id: 153,
        name: "Xojiyev Akram",
        code: "SD-Nam-ag-d0_9",
        isActive: true,
        orders: 257,
        clients: 135
      }
    ]);
    expect(plan).toEqual([{ keepId: 20, dropIds: [153] }]);
  });
});
