import { describe, expect, it } from "vitest";
import { coerceExcelCell, parseExcelNumber } from "@/lib/excel-cell-value.pure";

describe("parseExcelNumber", () => {
  it("parses plain and spaced money strings", () => {
    expect(parseExcelNumber("-7821000")).toBe(-7821000);
    expect(parseExcelNumber("-7 821 000")).toBe(-7821000);
    expect(parseExcelNumber("1 234,50")).toBe(1234.5);
    expect(parseExcelNumber("62.5")).toBe(62.5);
  });

  it("parses unicode minus and thin/nbsp spaces from UI grouping", () => {
    expect(parseExcelNumber("\u22127\u00A0821\u00A0000")).toBe(-7821000);
    expect(parseExcelNumber("\u221262\u202F166\u202F060")).toBe(-62166060);
  });

  it("keeps phones and codes as non-numeric", () => {
    expect(parseExcelNumber("998912011410")).toBeNull();
    expect(parseExcelNumber("PMQQ006")).toBeNull();
    expect(parseExcelNumber("b1_2328")).toBeNull();
    expect(parseExcelNumber("31.08.2028")).toBeNull();
  });

  it("keeps agent-annotated debt text as non-numeric", () => {
    expect(parseExcelNumber("-7821000 (NASRIDDINOV)")).toBeNull();
  });
});

describe("coerceExcelCell", () => {
  it("returns numbers for money strings so Excel stores numeric cells", () => {
    expect(coerceExcelCell("-62 166 060")).toBe(-62166060);
    expect(coerceExcelCell("0")).toBe(0);
    expect(coerceExcelCell(1234.5)).toBe(1234.5);
  });

  it("leaves text cells as NFC strings", () => {
    expect(coerceExcelCell("NASRIDDINOV SAMADXON")).toBe("NASRIDDINOV SAMADXON");
    expect(coerceExcelCell("998912011410")).toBe("998912011410");
    expect(coerceExcelCell(null)).toBe("");
  });
});
