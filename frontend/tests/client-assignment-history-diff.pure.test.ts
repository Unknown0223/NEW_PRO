import { describe, expect, it } from "vitest";
import { describeSectionChange } from "@/lib/client-assignment-history-diff.pure";

const slot = (
  n: number,
  agent_id: number | null,
  expeditor_user_id: number | null = null,
  visit_weekdays: number[] = []
) => ({ slot: n, agent_id, expeditor_user_id, visit_weekdays, work_slot_id: null });

const names = {
  "user:133": "Mirzaraimov",
  "user:9": "Abdullayev",
  "user:74": "Ekspeditor A",
  "tag:1": "VIP",
  "tag:2": "Chakana",
  "warehouse:5": "Asosiy ombor",
  "cash_desk:3": "Kassa 1"
};

describe("describeSectionChange — komanda", () => {
  it("faqat o'zgargan maydonlar, nom bilan", () => {
    expect(
      describeSectionChange("team", [slot(1, 133, 74, [1, 3])], [slot(1, 9, 74, [1, 3])], names)
    ).toEqual([{ label: "Напр. 1 · Агент", from: "Mirzaraimov", to: "Abdullayev" }]);
  });

  it("kunlar va yangi slot", () => {
    expect(
      describeSectionChange("team", [slot(1, 9, null, [1, 3])], [slot(1, 9, null, [])], names)
    ).toEqual([{ label: "Напр. 1 · Дни визита", from: "Пн, Ср", to: "—" }]);
    expect(describeSectionChange("team", [slot(1, 9)], [slot(1, 9), slot(2, 133)], names)).toEqual([
      { label: "Напр. 2 · Агент", from: "—", to: "Mirzaraimov" }
    ]);
  });

  it("before yo'q — 'неизвестно' dan", () => {
    expect(describeSectionChange("team", null, [slot(1, 9)], names)).toEqual([
      { label: "Напр. 1 · Агент", from: "неизвестно", to: "Abdullayev" }
    ]);
  });

  it("nomi topilmasa — #id", () => {
    expect(describeSectionChange("team", [slot(1, 5)], [slot(1, 6)], {})).toEqual([
      { label: "Напр. 1 · Агент", from: "#5", to: "#6" }
    ]);
  });
});

describe("describeSectionChange — skalyar va teglar", () => {
  it("kategoriya: faqat o'zgargan maydon", () => {
    expect(describeSectionChange("category", { category: "A" }, { category: "B" }, names)).toEqual([
      { label: "Категория", from: "A", to: "B" }
    ]);
  });

  it("bo'sh qiymat — «—», bool — Да/Нет", () => {
    expect(
      describeSectionChange(
        "dolg",
        { allow_order_with_debt: false, allow_consignment: null },
        { allow_order_with_debt: true, allow_consignment: null },
        names
      )
    ).toEqual([{ label: "Заказ в долг", from: "Нет", to: "Да" }]);
  });

  it("ombor va kassa — nom bilan", () => {
    expect(
      describeSectionChange(
        "sklad_kassa",
        { warehouse_id: 5, cash_desk_id: null },
        { warehouse_id: 5, cash_desk_id: 3 },
        names
      )
    ).toEqual([{ label: "Касса", from: "—", to: "Kassa 1" }]);
  });

  it("kredit limiti — raqam formatlanadi", () => {
    const [line] = describeSectionChange(
      "kredit_limit",
      { credit_limit: 0 },
      { credit_limit: 1500000 },
      names
    );
    expect(line?.to).toBe((1500000).toLocaleString("ru-RU"));
  });

  it("teglar — qo'shilgan va olib tashlangan nomlar", () => {
    expect(describeSectionChange("tags", [1], [1, 2], names)).toEqual([
      { label: "Теги", from: "VIP", to: "VIP, Chakana" }
    ]);
    expect(describeSectionChange("tags", [1, 2], [1, 2], names)).toEqual([]);
  });

  it("before yo'q skalyar — 'неизвестно'", () => {
    expect(describeSectionChange("territory", null, { region: "Andijon" }, names)).toEqual([
      { label: "Область", from: "неизвестно", to: "Andijon" }
    ]);
  });
});
