import { describe, expect, it } from "vitest";
import {
  mapSalesDocExcelBalanceRows,
  parseSalesDocExcelNumber,
  pickSalesDocBalanceColumns
} from "../scripts/lib/salesdoc-excel-balances.pure";

describe("salesdoc-excel-balances.pure", () => {
  it("parses spaced / comma numbers", () => {
    expect(parseSalesDocExcelNumber("-664,900")).toBe(-664900);
    expect(parseSalesDocExcelNumber("-664900")).toBe(-664900);
    expect(parseSalesDocExcelNumber("1 234.5")).toBe(1234.5);
    expect(parseSalesDocExcelNumber("-12,5")).toBe(-12.5);
  });

  it("picks FARQ/DOKTOR columns when present", () => {
    const cols = [
      "Ид клиента",
      "Клиент",
      "ARENA",
      "SALES DOKTOR",
      "FARQ"
    ];
    const p = pickSalesDocBalanceColumns(cols);
    expect(p.sourceCol).toBe("DOKTOR");
    expect(p.sdCol).toBe("SALES DOKTOR");
    expect(p.farqCol).toBe("FARQ");
  });

  it("picks Общий when DOKTOR absent", () => {
    const cols = [
      "ИД клиента",
      "Название клиента",
      "Общий",
      "Код агента",
      "Агент",
      "Экспедитор"
    ];
    const p = pickSalesDocBalanceColumns(cols);
    expect(p.sourceCol).toBe("OBSHIY");
    expect(p.sdCol).toBe("Общий");
    expect(p.agentCodeCol).toBe("Код агента");
  });

  it("maps Общий export rows including agent fields", () => {
    const cols = [
      "ИД клиента",
      "Название клиента",
      "Общий",
      "Код агента",
      "Агент",
      "Экспедитор"
    ];
    const rows = mapSalesDocExcelBalanceRows(
      [
        {
          "ИД клиента": "d8_20",
          "Название клиента": "NASIBA OPA YAYMA",
          Общий: -664900,
          "Код агента": "PMAND008",
          Агент: "Jakbarova Muslima",
          Экспедитор: "SVR-1"
        }
      ],
      cols
    );
    expect(rows).toEqual([
      {
        code: "d8_20",
        name: "NASIBA OPA YAYMA",
        arena: 0,
        sd: -664900,
        farq: 0,
        agentCode: "PMAND008",
        agentName: "Jakbarova Muslima",
        expeditor: "SVR-1",
        sourceCol: "OBSHIY"
      }
    ]);
  });
});
