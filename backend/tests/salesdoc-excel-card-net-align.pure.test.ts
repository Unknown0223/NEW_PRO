import { describe, expect, it } from "vitest";
import {
  excelAlignPaymentNumber,
  planExcelCardNetAlignments
} from "../scripts/lib/salesdoc-excel-card-net-align.pure";

describe("salesdoc-excel-card-net-align.pure", () => {
  it("builds stable payment number from client code", () => {
    expect(excelAlignPaymentNumber("d8_20")).toBe("sd-excel-align-d8_20");
    expect(excelAlignPaymentNumber("d8_20", "sd-qoqon-align")).toBe(
      "sd-qoqon-align-d8_20"
    );
  });

  it("plans payment when card_net is below excel", () => {
    const plan = planExcelCardNetAlignments([
      { clientId: 1, clientCode: "d8_20", excel: -664900, cardNet: -2311900 }
    ]);
    expect(plan).toEqual([
      {
        clientId: 1,
        clientCode: "d8_20",
        number: "sd-excel-align-d8_20",
        entryKind: "payment",
        amount: 1647000
      }
    ]);
  });

  it("plans client_expense when card_net is above excel", () => {
    const plan = planExcelCardNetAlignments([
      { clientId: 2, clientCode: "q9_40", excel: -400500, cardNet: 0 }
    ]);
    expect(plan).toEqual([
      {
        clientId: 2,
        clientCode: "q9_40",
        number: "sd-excel-align-q9_40",
        entryKind: "client_expense",
        amount: 400500
      }
    ]);
  });

  it("skips when already matched within 1 sum", () => {
    expect(
      planExcelCardNetAlignments([
        { clientId: 3, clientCode: "x1", excel: -100, cardNet: -100.4 }
      ])
    ).toEqual([]);
  });
});
