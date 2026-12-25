import { describe, expect, it } from "vitest";
import { canResubmitStaffTransfer } from "../src/modules/staff-transfer/staff-transfer-lifecycle.pure";
import { previewDebtFromBalances, previewTeamCount } from "../src/modules/staff-transfer/staff-transfer-preview.pure";
import { webCredentialsNeeded } from "../src/modules/staff-transfer/staff-transfer-web.pure";
import { canCancelStaffTransfer, managerRequiredForRole } from "../src/modules/staff-transfer/staff-transfer-lifecycle.pure";
import { chainIncludesApprover } from "../src/modules/staff-transfer/staff-transfer-chain.pure";
import { hireRequestError, fireRequestError } from "../src/modules/staff-transfer/staff-transfer-hire.pure";
import { payrollMonthSegments } from "../src/modules/staff-transfer/staff-transfer-payroll.pure";
import { classifyNotification } from "../src/modules/tg-app/tg-notify";
import { withDirectorApproverFallback } from "../src/modules/staff-transfer/staff-transfer-chain.pure";
import { leftoverPayrollSegments, scaleKpiByShare } from "../src/modules/staff-transfer/staff-transfer-payroll.pure";
import { slotAssignBlockedByOpenTransfer } from "../src/modules/staff-transfer/staff-transfer-slot.pure";

describe("staff transfer remaining plan gaps", () => {
  it("faqat qaytarilgan so'rov qayta yuboriladi", () => {
    expect(canResubmitStaffTransfer("returned")).toBe(true);
    expect(canResubmitStaffTransfer("pending")).toBe(false);
    expect(canResubmitStaffTransfer("approved")).toBe(false);
    expect(canResubmitStaffTransfer("applied")).toBe(false);
    expect(canResubmitStaffTransfer("cancelled")).toBe(false);
  });

  it("preview jamoa soni va qarzni ko'rsatadi", () => {
    expect(
      previewTeamCount(10, [
        { id: 1, manager_user_id: 10, supervisor_user_id: null, role: "cashier" },
        { id: 2, manager_user_id: null, supervisor_user_id: 10, role: "agent" },
        { id: 3, manager_user_id: 11, supervisor_user_id: 10, role: "agent" },
        { id: 4, manager_user_id: 10, supervisor_user_id: null, role: "agent" }
      ])
    ).toBe(3);
    expect(previewDebtFromBalances([-1500.5, 200, -20, 0])).toEqual({ clients: 2, amount: 1520.5 });
  });

  it("mobil → veb: login bor, parol faqat kerak bo'lsa", () => {
    expect(
      webCredentialsNeeded("agent", "operator", { login: "agent1", password_hash: "hash", must_change_password: false })
    ).toEqual({ login: false, password: false });
    expect(
      webCredentialsNeeded("agent", "operator", { login: "", password_hash: "hash", must_change_password: false })
    ).toEqual({ login: true, password: false });
    expect(
      webCredentialsNeeded("collector", "cashier", { login: "c1", password_hash: "", must_change_password: false })
    ).toEqual({ login: false, password: true });
    expect(
      webCredentialsNeeded("expeditor", "operator", { login: "e1", password_hash: "hash", must_change_password: true })
    ).toEqual({ login: false, password: true });
    expect(
      webCredentialsNeeded("cashier", "operator", { login: "k1", password_hash: "hash", must_change_password: false })
    ).toEqual({ login: false, password: false });
  });

  it("rahbar direktordan tashqari majburiy; bekor faqat pending", () => {
    expect(managerRequiredForRole("cashier")).toBe(true);
    expect(managerRequiredForRole("director")).toBe(false);
    expect(canCancelStaffTransfer("pending")).toBe(true);
    expect(canCancelStaffTransfer("approved")).toBe(false);
    expect(canCancelStaffTransfer("returned")).toBe(false);
  });

  it("zanjirga admin sozlamasiz kirmaydi", () => {
    const settings = { approver_roles: ["supervisor", "director"], approver_user_ids: [] as number[] };
    expect(chainIncludesApprover({ id: 1, role: "admin" }, settings)).toBe(false);
    expect(chainIncludesApprover({ id: 2, role: "director" }, settings)).toBe(true);
    expect(chainIncludesApprover({ id: 9, role: "admin" }, { ...settings, approver_user_ids: [9] })).toBe(true);
    expect(chainIncludesApprover({ id: 3, role: "hr" }, settings)).toBe(false);
  });

  it("ishga qabul va bo'shatish so'rovi tekshiriladi", () => {
    expect(hireRequestError({ to_role: "agent", hire_name: "Иван", hire_login: "ivan1", hire_password: "Secret123", manager_id: 4 })).toBeNull();
    expect(hireRequestError({ to_role: "admin", hire_name: "Иван", hire_login: "ivan1", hire_password: "Secret123", manager_id: 4 })).toBe("ADMIN_TARGET");
    expect(hireRequestError({ to_role: "agent", hire_name: "Иван", hire_login: "ivan1", hire_password: "Secret123", manager_id: null })).toBe("NO_MANAGER");
    expect(fireRequestError({ user_id: 5, is_active: true })).toBeNull();
    expect(fireRequestError({ user_id: 5, is_active: false })).toBe("BAD_USER");
  });

  it("oy o'rtasida yuqoriga o'tish oylikni ikki qatorga bo'ladi", () => {
    const promo = [{ from_role: "agent", to_role: "supervisor", effective_date: new Date("2026-12-15T00:00:00Z") }];
    expect(payrollMonthSegments("supervisor", promo, 2026, 12)).toEqual([
      { segment: 0, from_day: 1, to_day: 14, role: "agent" },
      { segment: 1, from_day: 15, to_day: 31, role: "supervisor" }
    ]);
    const demo = [{ from_role: "supervisor", to_role: "agent", effective_date: new Date("2026-12-15T00:00:00Z") }];
    expect(payrollMonthSegments("agent", demo, 2026, 12)).toEqual([
      { segment: 0, from_day: 1, to_day: 31, role: "supervisor" }
    ]);
    expect(payrollMonthSegments("agent", [], 2026, 12)).toEqual([
      { segment: 0, from_day: 1, to_day: 31, role: "agent" }
    ]);
  });

  it("sinov eslatmasi Telegramda reminder turiga tushadi", () => {
    expect(classifyNotification("/staff-transfers", "Испытательный срок заканчивается")).toBe("reminder");
    expect(classifyNotification("/staff-transfers", "Испытательный срок завершён")).toBe("reminder");
  });

  it("direktor rahbarsiz bo'lsa zanjir sozlamadagi tasdiqlovchilardan olinadi", () => {
    expect(withDirectorApproverFallback([], { id: 1, role: "director" }, { approver_user_ids: [9, 1] })).toEqual([
      { step: 1, user_id: 9 }
    ]);
    expect(withDirectorApproverFallback([{ step: 1, user_id: 4 }], { id: 1, role: "director" }, { approver_user_ids: [9] })).toEqual([
      { step: 1, user_id: 4 }
    ]);
    expect(withDirectorApproverFallback([], { id: 2, role: "cashier" }, { approver_user_ids: [9] })).toEqual([]);
  });

  it("bitta segment qolganda eski 1-segment o'chiriladi; fakt kun ulushiga bo'linadi", () => {
    expect(leftoverPayrollSegments([0])).toEqual([1]);
    expect(leftoverPayrollSegments([0, 1])).toEqual([]);
    expect(scaleKpiByShare({ cost: 100, count: 10, volume: 4, acb: 2, order_count: 8 }, 0.5)).toEqual({
      cost: 50,
      count: 5,
      volume: 2,
      acb: 1,
      order_count: 4
    });
  });

  it("ochiq so'rov band qilgan joyga boshqa xodim biriktirilmaydi", () => {
    expect(slotAssignBlockedByOpenTransfer({ user_id: 10 }, 11)).toBe(true);
    expect(slotAssignBlockedByOpenTransfer({ user_id: 10 }, 10)).toBe(false);
    expect(slotAssignBlockedByOpenTransfer({ user_id: null }, 11)).toBe(true);
    expect(slotAssignBlockedByOpenTransfer(null, 11)).toBe(false);
  });
});
