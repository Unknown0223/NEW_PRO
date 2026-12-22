import { describe, expect, it } from "vitest";
import {
  RES_PRIMARY_KPI_GROUP_NAMES,
  resolveResKpiGroupName,
  resExcelProductBindings
} from "../src/modules/payroll/payroll.res-kpi-map.pure";

describe("resolveResKpiGroupName", () => {
  it("Andijon Excel yorliqlarini SA guruh nomlariga moslashtiradi", () => {
    expect(resolveResKpiGroupName("Помпи ЛП (kPl-1)")).toBe("POMPI LIPUCHKA");
    expect(resolveResKpiGroupName("ЖС- (kPl-2)")).toBe("ZERELLE");
    expect(resolveResKpiGroupName("Бебелис Помпи ТР (kPI3)")).toBe("BEBILIS & POMPI");
    expect(resolveResKpiGroupName("ЧИКАКО")).toBe("CHIKAKO");
  });

  it("noma'lum yorliqni null qaytaradi", () => {
    expect(resolveResKpiGroupName("LIVIAL")).toBeNull();
  });
});

describe("resExcelProductBindings", () => {
  it("4 KPI slotiga mahsulot kodlarini beradi", () => {
    const b = resExcelProductBindings();
    expect(RES_PRIMARY_KPI_GROUP_NAMES).toEqual([
      "POMPI LIPUCHKA",
      "ZERELLE",
      "BEBILIS & POMPI",
      "CHIKAKO"
    ]);
    expect(b.get("POMPI LIPUCHKA")).toContain("T-0170");
    expect(b.get("ZERELLE")).toContain("EJ-001");
    expect(b.get("BEBILIS & POMPI")).toContain("G-BT001");
    expect(b.get("CHIKAKO")).toContain("G-CK001");
  });
});
