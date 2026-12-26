import { describe, expect, it } from "vitest";
import {
  formatStaffTransferDateRu,
  staffTransferRoleLabel
} from "../src/modules/staff-transfer/staff-transfer-role-label.pure";

describe("staff transfer role labels", () => {
  it("uses Russian role names in notifications", () => {
    expect(staffTransferRoleLabel("agent")).toBe("Агент");
    expect(staffTransferRoleLabel("supervisor")).toBe("Супервайзер");
    expect(staffTransferRoleLabel("operator")).toBe("Оператор");
    expect(staffTransferRoleLabel("unknown_role")).toBe("unknown_role");
  });

  it("formats notification dates as day.month.year", () => {
    expect(formatStaffTransferDateRu(new Date("2026-12-31T00:00:00.000Z"))).toBe("31.12.2026");
  });
});
