/**
 * Tasdiqlash kartasidagi «eski → yangi» diff (sof).
 */
import { describe, expect, it } from "vitest";
import {
  changesSummary,
  diffForPreview,
  diffFromParams,
  displayValue,
  fieldLabel
} from "../src/modules/ai/ai.write.diff";

describe("fieldLabel", () => {
  it("lug‘atdagi nomlar odam tilida", () => {
    expect(fieldLabel("price")).toBe("Narx");
    expect(fieldLabel("client_id")).toBe("Mijoz");
    expect(fieldLabel("due_date")).toBe("Muddat");
  });

  it("noma’lum kalit — bo‘shliqlar bilan, `_id` olib tashlanadi", () => {
    expect(fieldLabel("delivery_zone_id")).toBe("Delivery zone");
  });
});

describe("displayValue", () => {
  it("son, mantiqiy, bo‘sh qiymatlar", () => {
    expect(displayValue(12000)).toBe("12000");
    expect(displayValue(true)).toBe("ha");
    expect(displayValue(null)).toBe("—");
    expect(displayValue("")).toBe("—");
  });

  it("obyekt — nomi bilan, massiv — vergul bilan", () => {
    expect(displayValue({ id: 3, name: "Chilonzor" })).toBe("Chilonzor");
    expect(displayValue(["a", "b"])).toBe("a, b");
    expect(displayValue({})).toBe("—");
  });
});

describe("diffFromParams", () => {
  it("from/to juftligi bitta o‘zgarish", () => {
    const changes = diffFromParams({ price: "narx", from: 12000, to: 15000 });
    expect(changes).toEqual([{ field: "Narx", from: "12000", to: "15000" }]);
  });

  it("old/new variantlari ham ishlaydi", () => {
    const changes = diffFromParams({ status: 1, old: "yangi", new: "tasdiqlangan" });
    expect(changes[0].from).toBe("yangi");
    expect(changes[0].to).toBe("tasdiqlangan");
  });

  it("updates obyekti — har bir maydon", () => {
    const changes = diffFromParams({ updates: { price: 5000, comment: "yangilandi" } });
    expect(changes).toHaveLength(2);
    expect(changes.map((c) => c.field)).toContain("Narx");
  });

  it("yaratish: skalyar parametrlar «— → qiymat»", () => {
    const changes = diffFromParams({ name: "Yangi mijoz", phone: "+998901112233", client_id: 4 });
    expect(changes.map((c) => c.field)).toEqual(["Nom", "Telefon"]);
    expect(changes[0].from).toBe("—");
  });

  it("8 tadan ko‘p o‘zgarish qirqiladi", () => {
    const params: Record<string, unknown> = {};
    for (let i = 0; i < 12; i += 1) params[`field_${i}`] = i;
    expect(diffFromParams(params)).toHaveLength(8);
  });
});

describe("diffForPreview", () => {
  it("jadvalda eski/yangi ustunlari bo‘lsa — qatorlar bo‘yicha", () => {
    const changes = diffForPreview({
      params: {},
      columns: ["Mahsulot", "Eski", "Yangi"],
      rows: [
        ["Non", "4 000", "5 000"],
        ["Sut", "9 000", "10 000"]
      ]
    });
    expect(changes).toHaveLength(2);
    expect(changes[0]).toEqual({ field: "Non", from: "4 000", to: "5 000" });
  });

  it("bunday ustunlar bo‘lmasa — parametrlar diffi", () => {
    const changes = diffForPreview({ params: { active: true } });
    expect(changes).toEqual([{ field: "Faol", from: "—", to: "ha" }]);
  });
});

describe("changesSummary", () => {
  it("qisqa matn, qolganlari sanaladi", () => {
    const text = changesSummary(
      [
        { field: "Narx", from: "1", to: "2" },
        { field: "Holat", from: "eski", to: "yangi" },
        { field: "Izoh", from: "—", to: "salom" },
        { field: "Nom", from: "a", to: "b" }
      ],
      2
    );
    expect(text).toBe("Narx: 1 → 2; Holat: eski → yangi; yana 2 ta");
    expect(changesSummary([])).toBe("");
  });
});
