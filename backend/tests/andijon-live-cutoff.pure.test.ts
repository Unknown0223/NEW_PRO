import { describe, expect, it } from "vitest";
import {
  ANDIJON_LIVE_CUTOFF_DEFAULT,
  filterRosterCodesPresentInDetail,
  isBeforeLiveCutoff,
  isSalesDocAndijonOrderNumber,
  planAndijonOrphanSlotCodesToEnd,
  planNamanganOrphanSlotCodesToEnd,
  planQoqonOrphanSlotCodesToEnd,
  shouldImportDetailRowBeforeCutoff,
  shouldPreserveAndijonOrder,
  shouldPreserveAndijonPayment,
  shouldWipeAndijonOrder,
  shouldWipeAndijonPayment
} from "../scripts/lib/andijon-live-cutoff.pure";

describe("andijon live cutoff", () => {
  it("treats days before 2026-12-01 as wipe zone", () => {
    expect(isBeforeLiveCutoff("2026-11-30")).toBe(true);
    expect(isBeforeLiveCutoff("2026-12-01")).toBe(false);
    expect(isBeforeLiveCutoff("2026-12-08")).toBe(false);
    expect(ANDIJON_LIVE_CUTOFF_DEFAULT).toBe("2026-12-01");
  });

  it("preserves Dec app orders and wipes pre-cutoff history", () => {
    expect(
      shouldPreserveAndijonOrder({ number: "95946", createdAtDay: "2026-12-08" })
    ).toBe(true);
    expect(
      shouldWipeAndijonOrder({ number: "d0_9222", createdAtDay: "2026-11-12" })
    ).toBe(true);
    expect(
      shouldWipeAndijonOrder({ number: "d0_9222", createdAtDay: "2026-12-01" })
    ).toBe(false);
  });

  it("wipes payments by paid_at day, else created_at if paid empty", () => {
    expect(shouldWipeAndijonPayment({ paidAtDay: "2026-11-30" })).toBe(true);
    expect(shouldPreserveAndijonPayment({ paidAtDay: "2026-12-03" })).toBe(true);
    expect(shouldWipeAndijonPayment({ paidAtDay: null, createdAtDay: "2026-11-20" })).toBe(true);
    expect(shouldWipeAndijonPayment({ paidAtDay: null, createdAtDay: "2026-12-05" })).toBe(false);
    expect(shouldWipeAndijonPayment({ paidAtDay: null, createdAtDay: null })).toBe(false);
  });

  it("imports detail rows strictly before cutoff", () => {
    expect(shouldImportDetailRowBeforeCutoff("2026-11-30")).toBe(true);
    expect(shouldImportDetailRowBeforeCutoff("2026-12-01")).toBe(false);
  });

  it("recognizes SalesDoc Andijon order numbers", () => {
    expect(isSalesDocAndijonOrderNumber("d0_9222")).toBe(true);
    expect(isSalesDocAndijonOrderNumber("95946")).toBe(false);
  });

  it("ends orphan SD-And slots when roster codes exist", () => {
    const ended = planAndijonOrphanSlotCodesToEnd(
      [
        { slot_code: "PMAND005" },
        { slot_code: "SD-And-ag-d0_8" },
        { slot_code: "SD-And-ex-d0_1" },
        { slot_code: "PMAND100" }
      ],
      ["PMAND005", "ANDEX001"]
    );
    expect(ended).toEqual(["PMAND100", "SD-And-ag-d0_8", "SD-And-ex-d0_1"]);
  });

  it("keeps only detail agent codes that exist on roster", () => {
    expect(
      filterRosterCodesPresentInDetail(
        ["PMAND005", "PMAND099", "pmand002"],
        ["PMAND001", "PMAND002", "PMAND005", "ANDEX001"]
      )
    ).toEqual(["PMAND002", "PMAND005"]);
  });

  it("ends orphan SD-Nam slots when Namangan roster codes exist", () => {
    const ended = planNamanganOrphanSlotCodesToEnd(
      [
        { slot_code: "PMNAM003" },
        { slot_code: "SD-Nam-ag-d0_8" },
        { slot_code: "SD-Nam-ex-d0_1" },
        { slot_code: "PMNAM100" }
      ],
      ["PMNAM003", "NAMEX001"]
    );
    expect(ended).toEqual(["PMNAM100", "SD-Nam-ag-d0_8", "SD-Nam-ex-d0_1"]);
  });

  it("ends orphan SD-Qoq / f5 slots when Qoqon roster codes exist", () => {
    const ended = planQoqonOrphanSlotCodesToEnd(
      [
        { slot_code: "PMQQ002" },
        { slot_code: "SD-Qoq-ag-d0_8" },
        { slot_code: "f5-old" },
        { slot_code: "PMQQ100" }
      ],
      ["PMQQ002", "QQEX001"]
    );
    expect(ended).toEqual(["PMQQ100", "SD-Qoq-ag-d0_8", "f5-old"]);
  });
});
