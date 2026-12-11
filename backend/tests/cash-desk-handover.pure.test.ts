import { describe, expect, it } from "vitest";
import { parseHandoverAmount } from "../src/modules/cash-desks/cash-desk-handover.pure";

describe("cash desk handover", () => {
  it("skips empty and zero", () => {
    expect(parseHandoverAmount(null)).toBeNull();
    expect(parseHandoverAmount(undefined)).toBeNull();
    expect(parseHandoverAmount(0)).toBeNull();
  });

  it("keeps a positive amount in tiyin", () => {
    expect(parseHandoverAmount(1500.126)).toBe(1500.13);
  });

  it("rejects a negative amount", () => {
    expect(() => parseHandoverAmount(-1)).toThrow("BAD_HANDOVER_AMOUNT");
  });
});
