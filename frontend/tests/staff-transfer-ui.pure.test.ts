import { describe, expect, it } from "vitest";
import { accessRoleLabel } from "@/lib/access-role-label";
import { staffPickerDisplayName } from "@/lib/person-display";
import { formatStaffTransferDate, staffTransferRoleOptions } from "@/components/staff-transfer/staff-transfer-ui";
import { auditTime } from "@/components/plans/taklifiy-reja/lib/audit";

describe("staff transfer UI language", () => {
  it("formats dates as day.month.year for the Russian interface", () => {
    expect(formatStaffTransferDate("2026-12-26")).toBe("26.12.2026");
    expect(formatStaffTransferDate("")).toBe("—");
    expect(auditTime("2026-12-25T14:08:00")).toMatch(/^25\.12\.2026, 14:08$/);
  });

  it("uses the same singular role names as the rest of the panel", () => {
    const options = staffTransferRoleOptions();
    expect(options.find((o) => o.value === "supervisor")?.label).toBe("Супервайзер");
    expect(options.find((o) => o.value === "operator")?.label).toBe(accessRoleLabel("operator"));
    expect(options.some((o) => o.label === "Супервайзеры")).toBe(false);
    expect(options.some((o) => o.value === "admin")).toBe(false);
  });

  it("shows staff picker labels through the shared display name helper", () => {
    expect(staffPickerDisplayName({ id: 7, name: "Иванов Иван" })).toBe("Иван Иванов");
    expect(staffPickerDisplayName({ id: 8, name: "" })).toBe("#8");
  });
});
