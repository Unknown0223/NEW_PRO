import { describe, expect, it } from "vitest";
import {
  excelAlignPaymentNumber,
  planExcelCardNetAlignments,
  summarizeExcelCardNetGaps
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

  it("plans outside Excel target 0 as payment when card_net is negative", () => {
    const plan = planExcelCardNetAlignments(
      [
        {
          clientId: 9,
          clientCode: "j3_7629",
          excel: 0,
          cardNet: -19566984
        }
      ],
      "sd-namangan-excel-align"
    );
    expect(plan).toEqual([
      {
        clientId: 9,
        clientCode: "j3_7629",
        number: "sd-namangan-excel-align-j3_7629",
        entryKind: "payment",
        amount: 19566984
      }
    ]);
  });

  it("summarizes excel vs card_net gaps for Namangan reconcile report", () => {
    expect(
      summarizeExcelCardNetGaps([
        { clientId: 1, clientCode: "a", excel: -1000, cardNet: -1000 },
        { clientId: 2, clientCode: "b", excel: -5000, cardNet: 0 },
        { clientId: 3, clientCode: "c", excel: -200, cardNet: -250 }
      ])
    ).toEqual({
      matched: 1,
      mismatched: 2,
      excelSum: -6200,
      cardNetSum: -1250,
      absGapSum: 5050
    });
  });

  it("plans Namangan Excel 02_38_25 farqlar (prefix sd-namangan-excel-align)", () => {
    const prefix = "sd-namangan-excel-align";
    const plan = planExcelCardNetAlignments(
      [
        {
          clientId: 1,
          clientCode: "f2_6593",
          excel: -10200000,
          cardNet: 0
        },
        {
          clientId: 2,
          clientCode: "d6_7627",
          excel: -660000,
          cardNet: -3060000
        },
        {
          clientId: 3,
          clientCode: "c4_303",
          excel: -100000,
          cardNet: -1000000
        },
        {
          clientId: 4,
          clientCode: "b0_7625",
          excel: -5259000,
          cardNet: -5759000
        }
      ],
      prefix
    );
    expect(plan).toEqual([
      {
        clientId: 1,
        clientCode: "f2_6593",
        number: "sd-namangan-excel-align-f2_6593",
        entryKind: "client_expense",
        amount: 10200000
      },
      {
        clientId: 2,
        clientCode: "d6_7627",
        number: "sd-namangan-excel-align-d6_7627",
        entryKind: "payment",
        amount: 2400000
      },
      {
        clientId: 3,
        clientCode: "c4_303",
        number: "sd-namangan-excel-align-c4_303",
        entryKind: "payment",
        amount: 900000
      },
      {
        clientId: 4,
        clientCode: "b0_7625",
        number: "sd-namangan-excel-align-b0_7625",
        entryKind: "payment",
        amount: 500000
      }
    ]);
  });
});
