import { describe, expect, it } from "vitest";
import { mergeLeftoverRefOpts } from "./ref-leftover.pure.js";

describe("bot leftover ref options", () => {
  it("does not add a leftover whose name or code is already a catalog option", () => {
    const merged = mergeLeftoverRefOpts(
      [{ value: "HORECA", label: "HoReCa" }],
      ["HORECA", "HoReCa", "LEGACY"]
    );
    expect(merged).toEqual([
      { value: "HORECA", label: "HoReCa" },
      { value: "LEGACY", label: "LEGACY" }
    ]);
  });

  it("keeps a leftover code only when no catalog name exists", () => {
    expect(mergeLeftoverRefOpts([], ["BSALOONS"])).toEqual([{ value: "BSALOONS", label: "BSALOONS" }]);
  });
});
