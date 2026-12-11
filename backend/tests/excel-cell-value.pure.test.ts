import { describe, expect, it } from "vitest";
import { coerceExcelAoa, coerceExcelCell, parseExcelNumber } from "../src/lib/excel-cell-value.pure";

describe("parseExcelNumber", () => {
  it("parses spaced and unicode-minus money", () => {
    expect(parseExcelNumber("-7 821 000")).toBe(-7821000);
    expect(parseExcelNumber("\u22127\u00A0821\u00A0000")).toBe(-7821000);
  });

  it("keeps phones as text", () => {
    expect(parseExcelNumber("998912011410")).toBeNull();
  });
});

describe("coerceExcelAoa", () => {
  it("turns money strings into numbers in sheet rows", () => {
    const aoa = coerceExcelAoa([
      ["Клиент", "Общий"],
      ["Dismart", "-7 821 000"],
      ["Islomxon", "0"]
    ]);
    expect(aoa[1]![1]).toBe(-7821000);
    expect(aoa[2]![1]).toBe(0);
    expect(aoa[1]![0]).toBe("Dismart");
  });
});

describe("coerceExcelCell", () => {
  it("keeps boolean and empty", () => {
    expect(coerceExcelCell(true)).toBe(true);
    expect(coerceExcelCell(null)).toBe("");
  });
});
