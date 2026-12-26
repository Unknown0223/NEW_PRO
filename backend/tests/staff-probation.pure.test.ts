import { describe, expect, it } from "vitest";
import { probationEndDate, probationReminderDue } from "../src/modules/staff-transfer/staff-transfer-payroll.pure";

describe("staff probation", () => {
  it("sinov tugash sanasi rol sozlamasidagi kun bo'yicha", () => {
    expect(probationEndDate(new Date("2026-12-01T00:00:00Z"), 30)?.toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(probationEndDate(new Date("2026-12-01T00:00:00Z"), 0)).toBeNull();
  });

  it("eslatma bir marta: tugashidan 7 kun oldin va tugaganda", () => {
    const end = new Date("2026-12-31T00:00:00Z");
    expect(probationReminderDue(end, new Date("2026-12-20T00:00:00Z"), null, null)).toBeNull();
    expect(probationReminderDue(end, new Date("2026-12-24T00:00:00Z"), null, null)).toBe("ending");
    expect(probationReminderDue(end, new Date("2026-12-25T00:00:00Z"), new Date(), null)).toBeNull();
    expect(probationReminderDue(end, new Date("2026-12-31T00:00:00Z"), new Date(), null)).toBe("ended");
    expect(probationReminderDue(end, new Date("2027-01-02T00:00:00Z"), new Date(), new Date())).toBeNull();
  });
});
