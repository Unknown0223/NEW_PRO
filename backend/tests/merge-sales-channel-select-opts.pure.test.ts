import { describe, expect, it } from "vitest";
import { mergeSalesChannelSelectOpts } from "../src/modules/clients/clients.helpers";

describe("mergeSalesChannelSelectOpts", () => {
  it("katalog nomi bor kanalni kod bilan takrorlamaydi", () => {
    const opts = mergeSalesChannelSelectOpts(
      [{ code: "BSALOONS", name: "B.SALOONS" }],
      ["B.SALOONS"],
      ["BSALOONS"]
    );
    expect(opts).toEqual([{ value: "BSALOONS", label: "B.SALOONS" }]);
  });
});
