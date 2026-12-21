import { describe, expect, it } from "vitest";
import { mergeRefSelectOptions } from "../lib/ref-select-options";

describe("mergeRefSelectOptions", () => {
  it("fallback nom katalog yorlig‘i bilan bir xil bo‘lsa kodni qayta qo‘shmaydi", () => {
    const opts = mergeRefSelectOptions(
      "BSALOONS",
      [{ value: "BSALOONS", label: "B.SALOONS" }],
      ["B.SALOONS"]
    );
    expect(opts).toEqual([{ value: "BSALOONS", label: "B.SALOONS" }]);
  });
});
