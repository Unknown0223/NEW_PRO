import { describe, expect, it } from "vitest";
import {
  correctionFailure,
  formatStockShortageNotice
} from "../src/modules/stock/warehouse-correction.notice.pure";

describe("formatStockShortageNotice", () => {
  it("rezervdan pastga tushishda erkin qoldiq va kerakli miqdorni yozadi", () => {
    expect(
      formatStockShortageNotice({
        code: "BELOW_RESERVED",
        productName: "ZERELLE CLASSIK",
        warehouseName: "Andijon",
        qty: "200",
        reserved: "150",
        delta: "-80"
      })
    ).toBe(
      "На складе «Andijon» нельзя списать «ZERELLE CLASSIK»: свободно 50, нужно 80, в резерве 150. Документ не изменён."
    );
  });

  it("qoldiq noldan pastga tushsa ombordagi son va yechiladigan miqdorni yozadi", () => {
    expect(
      formatStockShortageNotice({
        code: "NEGATIVE_QTY",
        productName: "LIVIAL NOVA",
        warehouseName: "Qoqon",
        qty: "10",
        reserved: "0",
        delta: "-25"
      })
    ).toBe(
      "На складе «Qoqon» не хватает «LIVIAL NOVA»: есть 10, нужно списать 25. Документ не изменён."
    );
  });
});

describe("correctionFailure", () => {
  it("bo‘sh hujjat va takroriy tovar uchun tushunarli matn beradi", () => {
    expect(correctionFailure(new Error("EMPTY_ITEMS"))?.message).toBe(
      "Нет ни одной позиции с количеством. Укажите дельту хотя бы в одной строке."
    );
    expect(correctionFailure(new Error("DUPLICATE_PRODUCT"))?.message).toBe(
      "Один товар указан дважды. Оставьте одну строку."
    );
  });

  it("shortage maydonidan matn yig‘adi va kodni saqlaydi", () => {
    const error = new Error("BELOW_RESERVED") as Error & {
      shortage: {
        code: "BELOW_RESERVED";
        productName: string;
        warehouseName: string;
        qty: string;
        reserved: string;
        delta: string;
      };
    };
    error.shortage = {
      code: "BELOW_RESERVED",
      productName: "ZERELLE NOVA",
      warehouseName: "Namangan",
      qty: "200",
      reserved: "150",
      delta: "-80"
    };
    const failure = correctionFailure(error);
    expect(failure?.code).toBe("BelowReserved");
    expect(failure?.message).toContain("ZERELLE NOVA");
    expect(failure?.message).toContain("свободно 50");
  });
});
