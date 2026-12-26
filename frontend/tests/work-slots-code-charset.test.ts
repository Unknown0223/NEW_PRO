import { describe, expect, it } from "vitest";
import { isValidSlotCode, SLOT_CODE_CHARSET_ERROR } from "@/lib/work-slots-types";

describe("isValidSlotCode", () => {
  it("allows underscore from SalesDoc workplace codes", () => {
    expect(isValidSlotCode("SD-Nam-ag-d6_9")).toBe(true);
    expect(isValidSlotCode("SD-NAM-AG-D6_9")).toBe(true);
  });

  it("rejects spaces and other punctuation", () => {
    expect(isValidSlotCode("")).toBe(false);
    expect(isValidSlotCode("A MAIN")).toBe(false);
    expect(isValidSlotCode("A/MAIN")).toBe(false);
    expect(SLOT_CODE_CHARSET_ERROR).toContain("_");
  });
});
