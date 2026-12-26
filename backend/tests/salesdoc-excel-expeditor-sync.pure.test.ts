import { describe, expect, it } from "vitest";
import {
  buildExpeditorNameToUserId,
  planExcelExpeditorRemaps,
  primaryExcelExpeditorName
} from "../scripts/lib/salesdoc-excel-expeditor-sync.pure";

describe("salesdoc-excel-expeditor-sync.pure", () => {
  it("picks first expeditor name", () => {
    expect(primaryExcelExpeditorName("Baxritdinov Shavkat, Other")).toBe(
      "Baxritdinov Shavkat"
    );
  });

  it("prefers expeditor role when mapping names", () => {
    const m = buildExpeditorNameToUserId([
      { id: 1, name: "Baxritdinov Shavkat", role: "agent", is_active: true },
      { id: 2, name: "Baxritdinov Shavkat", role: "expeditor", is_active: true }
    ]);
    expect(m.get("baxritdinov shavkat")).toBe(2);
  });

  it("plans expeditor remaps when different", () => {
    const plan = planExcelExpeditorRemaps(
      [{ code: "a0_3471", expeditor: "Baxritdinov Shavkat" }],
      new Map([["a0_3471", [{ id: 10 }]]]),
      new Map([["baxritdinov shavkat", 76]]),
      new Map([[10, null]])
    );
    expect(plan).toEqual([
      {
        clientId: 10,
        clientCode: "a0_3471",
        toExpeditorId: 76,
        fromExpeditorId: null
      }
    ]);
  });
});
