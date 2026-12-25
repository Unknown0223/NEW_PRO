import { describe, expect, it } from "vitest";
import {
  DEFAULT_STAFF_TRANSFER_SETTINGS,
  isTransitionAllowed,
  probationDaysForRole,
  readStaffTransferSettings,
  validateStaffTransferSettings
} from "../src/modules/staff-transfer/staff-transfer-settings.pure";

describe("staff transfer settings", () => {
  it("sozlama yo'q bo'lsa standart: o'tish yo'q, rahbar rollar tasdiqlaydi", () => {
    const s = readStaffTransferSettings({});
    expect(s.allowed_transitions).toEqual([]);
    expect(s.approver_roles).toEqual(DEFAULT_STAFF_TRANSFER_SETTINGS.approver_roles);
    expect(s.approver_roles).not.toContain("hr");
  });

  it("buzilgan JSON xavfsiz o'qiladi", () => {
    const s = readStaffTransferSettings({
      staff_transfer: { allowed_transitions: "x", approver_user_ids: [1, "a", -2], probation_days_by_role: { agent: 999 } }
    });
    expect(s.allowed_transitions).toEqual([]);
    expect(s.approver_user_ids).toEqual([1]);
    expect(s.probation_days_by_role.agent).toBeUndefined();
  });

  it("admin maqsad rol bo'la olmaydi", () => {
    expect(
      validateStaffTransferSettings({ ...DEFAULT_STAFF_TRANSFER_SETTINGS, allowed_transitions: [{ from: "agent", to: "admin" }] })
    ).toBe("ADMIN_TARGET");
  });

  it("hr tasdiqlovchi rol bo'la olmaydi", () => {
    expect(
      validateStaffTransferSettings({ ...DEFAULT_STAFF_TRANSFER_SETTINGS, approver_roles: ["director", "hr"] })
    ).toBe("HR_APPROVER");
  });

  it("sinov kunlari 0..365", () => {
    expect(
      validateStaffTransferSettings({ ...DEFAULT_STAFF_TRANSFER_SETTINGS, probation_days_by_role: { supervisor: 366 } })
    ).toBe("BAD_PROBATION");
    expect(
      validateStaffTransferSettings({ ...DEFAULT_STAFF_TRANSFER_SETTINGS, probation_days_by_role: { supervisor: 60 } })
    ).toBeNull();
  });

  it("faqat sozlangan o'tish ruxsat etiladi", () => {
    const s = { ...DEFAULT_STAFF_TRANSFER_SETTINGS, allowed_transitions: [{ from: "agent", to: "supervisor" }] };
    expect(isTransitionAllowed(s, "agent", "supervisor")).toBe(true);
    expect(isTransitionAllowed(s, "supervisor", "agent")).toBe(false);
    expect(isTransitionAllowed(s, "agent", "agent")).toBe(false);
  });

  it("rol uchun sinov kuni, yo'q bo'lsa 0", () => {
    const s = { ...DEFAULT_STAFF_TRANSFER_SETTINGS, probation_days_by_role: { supervisor: 90 } };
    expect(probationDaysForRole(s, "supervisor")).toBe(90);
    expect(probationDaysForRole(s, "cashier")).toBe(0);
  });
});
