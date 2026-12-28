import { describe, expect, it } from "vitest";
import {
  isHistorySection,
  planSectionRestore,
  scalarStateFromRow,
  sectionPermissions,
  sectionStateEqual,
  sectionsForClientFields
} from "../src/modules/clients/client-history-sections.pure";

describe("client history sections (pure)", () => {
  it("maydon → bo'lim: faqat tarixga kiruvchi maydonlar", () => {
    expect(sectionsForClientFields(["region", "zone", "credit_limit", "name", "phone"])).toEqual(
      expect.arrayContaining(["territory", "kredit_limit"])
    );
    expect(sectionsForClientFields(["name", "phone"])).toEqual([]);
  });

  it("ruxsat: active — maqsad holatiga qarab", () => {
    expect(sectionPermissions("active", { is_active: true })).toEqual(["clients.klient.activate"]);
    expect(sectionPermissions("active", { is_active: false })).toEqual([
      "clients.klient.deactivate"
    ]);
    expect(sectionPermissions("team")).toEqual(["clients.gr_komanda.update"]);
  });

  it("isHistorySection: noma'lum bo'lim rad etiladi", () => {
    expect(isHistorySection("tags")).toBe(true);
    expect(isHistorySection("unknown")).toBe(false);
  });

  it("scalar holat: Decimal → number, bo'sh qator → null", () => {
    const decimalLike = { toNumber: () => 150000 };
    expect(scalarStateFromRow("kredit_limit", null)).toBeNull();
    expect(
      scalarStateFromRow("kredit_limit", { credit_limit: decimalLike } as Record<string, unknown>)
    ).toEqual({ credit_limit: 150000 });
  });

  it("tenglik: JSON kalitlar tartibiga bog'liq emas", () => {
    expect(sectionStateEqual("category", { category: "A", x: 1 }, { x: 1, category: "A" })).toBe(
      true
    );
    expect(sectionStateEqual("category", { category: "A" }, { category: "B" })).toBe(false);
  });

  it("tiklash: oldingi holat yo'q yoki taxminiy — approximate", () => {
    expect(
      planSectionRestore("category", [{ id: 1, before: null, approximate: false }], null, {
        category: "B"
      }).status
    ).toBe("approximate");
    expect(
      planSectionRestore(
        "category",
        [{ id: 1, before: { category: "A" }, approximate: true }],
        null,
        {
          category: "B"
        }
      ).status
    ).toBe("approximate");
  });

  it("tiklash: tarixdan keyin tashqarida o'zgargan — changed_since", () => {
    const plan = planSectionRestore(
      "category",
      [{ id: 1, before: { category: "A" }, approximate: false }],
      { category: "B" },
      { category: "C" }
    );
    expect(plan).toEqual({ status: "changed_since", target: null });
  });

  it("tiklash: oldingi holat hozirgi bilan bir xil — noop", () => {
    const plan = planSectionRestore(
      "category",
      [{ id: 1, before: { category: "A" }, approximate: false }],
      { category: "A" },
      { category: "A" }
    );
    expect(plan.status).toBe("noop");
  });

  it("tiklash: eng birinchi tanlangan before maqsad bo'ladi", () => {
    const plan = planSectionRestore(
      "category",
      [
        { id: 7, before: { category: "B" }, approximate: false },
        { id: 3, before: { category: "A" }, approximate: false }
      ],
      { category: "C" },
      { category: "C" }
    );
    expect(plan).toEqual({ status: "ok", target: { category: "A" } });
  });
});
