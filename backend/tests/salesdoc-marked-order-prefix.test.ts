import { describe, expect, it } from "vitest";
import { salesDocMarkedOrderPrefix, salesDocProductLabel, sdOrderNumber } from "../scripts/lib/salesdoc-andijon-dates";

describe("salesDocMarkedOrderPrefix", () => {
  it("Andijon (1) prefikssiz qoladi", () => {
    expect(salesDocMarkedOrderPrefix("1")).toBe("");
  });

  it("Namangan/Qoqon/Fargona Andijon d0_ bilan to‘qnashmasin", () => {
    expect(salesDocMarkedOrderPrefix("2")).toBe("f2-");
    expect(salesDocMarkedOrderPrefix("5")).toBe("qq_");
    expect(salesDocMarkedOrderPrefix("6")).toBe("f6-");
  });

  it("prefix qo‘yilganda raqamlar filial bo‘yicha ajraladi", () => {
    process.env.SALESDOC_ORDER_PREFIX = salesDocMarkedOrderPrefix("2");
    expect(sdOrderNumber("d0_42")).toBe("f2-d0_42");
    process.env.SALESDOC_ORDER_PREFIX = salesDocMarkedOrderPrefix("5");
    expect(sdOrderNumber("d0_42")).toBe("qq_d0_42");
    process.env.SALESDOC_ORDER_PREFIX = salesDocMarkedOrderPrefix("1");
    expect(sdOrderNumber("d0_42")).toBe("d0_42");
    delete process.env.SALESDOC_ORDER_PREFIX;
  });

  it("gaps ham marked bilan bir xil prefix oladi", () => {
    expect(salesDocMarkedOrderPrefix("2")).toBe("f2-");
    expect(salesDocMarkedOrderPrefix("5")).toBe("qq_");
  });

  it("mahsulot nomi katalogdan, bo‘sh bo‘lsa id", () => {
    expect(salesDocProductLabel("d0_8", "POMPI MINI №-4")).toBe("POMPI MINI №-4");
    expect(salesDocProductLabel("d0_8", "d0_8")).toBe("d0_8");
    expect(salesDocProductLabel("d0_8", "  ")).toBe("d0_8");
  });
});
