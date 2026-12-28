import { describe, expect, it } from "vitest";
import {
  salesDocAndijonPrefixedId,
  SALESDOC_ANDIJON_ID_PREFIX
} from "../scripts/lib/salesdoc-andijon-id.pure";

describe("salesDocAndijonPrefixedId", () => {
  it("adds an_ once", () => {
    expect(salesDocAndijonPrefixedId("d0_6688")).toBe("an_d0_6688");
    expect(salesDocAndijonPrefixedId("an_d0_6688")).toBe("an_d0_6688");
    expect(SALESDOC_ANDIJON_ID_PREFIX).toBe("an_");
  });

  it("keeps empty empty", () => {
    expect(salesDocAndijonPrefixedId("")).toBe("");
    expect(salesDocAndijonPrefixedId("  ")).toBe("");
  });
});
