import { describe, expect, it } from "vitest";
import {
  mapSimpleDebtExportRow,
  normalizeSalesDocHtmlComment,
  parseRuDebtAmount,
  parseRuDotDateToIso,
  parseSimpleDebtTipDoc,
  simpleDebtExpenseAmount
} from "../scripts/lib/salesdoc-simple-debt-export.pure";

describe("salesdoc-simple-debt-export.pure", () => {
  it("parses tip doc id and debt amount", () => {
    expect(parseSimpleDebtTipDoc("Долг                                                                                                                      (d3_9487)")).toEqual({
      tip: "Долг",
      docNumber: "d3_9487"
    });
    expect(parseRuDebtAmount("-58,768,200 (сум)")).toBe(-58768200);
    expect(simpleDebtExpenseAmount(-58768200)).toBe(58768200);
    expect(parseRuDotDateToIso("23.07.2026")).toBe("2026-07-23");
  });

  it("maps a Filial Klent export row", () => {
    const row = mapSimpleDebtExportRow({
      Дата: "23.07.2026",
      Тип: "Долг (d3_9487)",
      Долг: "-58,768,200 (сум)",
      Оплата: "",
      Агент: "",
      Экспедитор: "",
      Комментарии: "Фаробий 2 -&gt; 1023500 -&gt; ШУХРАТ АКА",
      Операция: "Удалить"
    });
    expect(row).toEqual({
      dateIso: "2026-07-23",
      docNumber: "d3_9487",
      amount: 58768200,
      comment: "Фаробий 2 -> 1023500 -> ШУХРАТ АКА",
      agent: "",
      expeditor: ""
    });
    expect(normalizeSalesDocHtmlComment("a -&gt; b")).toBe("a -> b");
  });
});
