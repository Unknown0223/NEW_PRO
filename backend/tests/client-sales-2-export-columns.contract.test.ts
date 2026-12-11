import { describe, expect, it } from "vitest";
import { CS2_CLIENT_EXPORT_HEADER_LABELS } from "../src/modules/reports/client-sales-2-client-columns.pure";

describe("client-sales-2 excel client sheet headers", () => {
  it("matches SD 2.0 default client columns", () => {
    expect(CS2_CLIENT_EXPORT_HEADER_LABELS).toEqual([
      "ID",
      "Название",
      "Фирма",
      "Телефон",
      "Адрес",
      "Категория",
      "Сумма",
      "Кол-во",
      "Объем",
      "Агент",
      "Территория"
    ]);
  });
});