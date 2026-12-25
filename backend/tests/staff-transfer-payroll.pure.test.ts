import { describe, expect, it } from "vitest";
import {
  isDemotion,
  payrollEffectiveMonth,
  probationEndDate,
  probationReminderDue,
  salaryRoleForMonth
} from "../src/modules/staff-transfer/staff-transfer-payroll.pure";

describe("staff transfer payroll & probation", () => {
  it("daraja pasaysa — pastga tushish", () => {
    expect(isDemotion("supervisor", "agent")).toBe(true);
    expect(isDemotion("agent", "supervisor")).toBe(false);
    expect(isDemotion("agent", "expeditor")).toBe(false);
  });

  it("yuqoriga — shu oydan, pastga — keyingi oy boshidan", () => {
    expect(payrollEffectiveMonth(new Date("2026-12-15T00:00:00Z"), false)).toBe("2026-12");
    expect(payrollEffectiveMonth(new Date("2026-12-15T00:00:00Z"), true)).toBe("2027-01");
    expect(payrollEffectiveMonth(new Date("2026-12-01T00:00:00Z"), true)).toBe("2027-01");
  });

  it("pastga tushgan oyda oylik eski rol bo'yicha, keyingi oyda yangi", () => {
    const history = [
      { from_role: "supervisor", to_role: "agent", effective_date: new Date("2026-12-15T00:00:00Z") }
    ];
    expect(salaryRoleForMonth("agent", history, 2026, 12)).toBe("supervisor");
    expect(salaryRoleForMonth("agent", history, 2027, 1)).toBe("agent");
  });

  it("yuqoriga o'tish shu oydan yangi rol", () => {
    const history = [
      { from_role: "agent", to_role: "supervisor", effective_date: new Date("2026-12-15T00:00:00Z") }
    ];
    expect(salaryRoleForMonth("supervisor", history, 2026, 12)).toBe("supervisor");
  });

  it("sinov tugash sanasi", () => {
    expect(probationEndDate(new Date("2026-12-01T00:00:00Z"), 60)?.toISOString().slice(0, 10)).toBe("2027-01-30");
    expect(probationEndDate(new Date("2026-12-01T00:00:00Z"), 0)).toBeNull();
  });

  it("eslatma: tugashiga 7 kun qolganda bir marta, tugaganda bir marta", () => {
    const end = new Date("2027-01-30T00:00:00Z");
    expect(probationReminderDue(end, new Date("2027-01-20T00:00:00Z"), null, null)).toBeNull();
    expect(probationReminderDue(end, new Date("2027-01-23T00:00:00Z"), null, null)).toBe("ending");
    expect(probationReminderDue(end, new Date("2027-01-24T00:00:00Z"), new Date(), null)).toBeNull();
    expect(probationReminderDue(end, new Date("2027-01-30T00:00:00Z"), new Date(), null)).toBe("ended");
    expect(probationReminderDue(end, new Date("2027-02-02T00:00:00Z"), new Date(), new Date())).toBeNull();
  });
});
