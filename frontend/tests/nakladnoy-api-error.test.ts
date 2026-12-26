import { describe, expect, it } from "vitest";
import { nakladnoyApiErrorMessage } from "@/lib/nakladnoy-api-error";

describe("nakladnoyApiErrorMessage", () => {
  it("shablon fayli yo‘q — xom kod emas, tushunarli matn", () => {
    const msg = nakladnoyApiErrorMessage({
      error: "NakladnoyTemplateMissing",
      message: "Шаблон Excel для этой накладной не найден на сервере."
    });
    expect(msg).toBe("Шаблон Excel для этой накладной не найден на сервере.");
    expect(nakladnoyApiErrorMessage({ error: "NakladnoyTemplateMissing" })).toContain("Шаблон");
  });

  it("ma’lum kodlar ruscha", () => {
    expect(nakladnoyApiErrorMessage({ error: "OrdersNotFound" })).toBe(
      "Некоторые заказы не найдены."
    );
    expect(nakladnoyApiErrorMessage({ error: "EmptyOrderIds" })).toBe("Заказ не выбран.");
    expect(nakladnoyApiErrorMessage({ error: "TooManyOrders" })).toContain("слишком много");
    expect(nakladnoyApiErrorMessage({ error: "PreviewNotSupported" })).toContain("Предпросмотр");
    expect(nakladnoyApiErrorMessage({ error: "InvalidExpeditorLoadingLayout" })).toContain(
      "шаблон"
    );
  });

  it("noma’lum kod + message → message; ikkalasi ham yo‘q → fallback", () => {
    expect(nakladnoyApiErrorMessage({ error: "SomeNewCode", message: "Что-то пошло не так" })).toBe(
      "Что-то пошло не так"
    );
    expect(nakladnoyApiErrorMessage({ error: "SomeNewCode" }, "Не удалось")).toBe("Не удалось");
    expect(nakladnoyApiErrorMessage(null, "Не удалось")).toBe("Не удалось");
    expect(nakladnoyApiErrorMessage({})).toBe("Ошибка запроса");
  });
});
