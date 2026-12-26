import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F2 picker labels hide slot codes when a name exists", () => {
  it("agent edit subtitle does not print work_slot_code", () => {
    const text = src("components/staff/agent-form-modal.tsx");
    expect(text).not.toMatch(/Рабочее место: \$\{r\.work_slot_code\}/);
  });

  it("expeditor config notice does not append work_slot_code", () => {
    const text = src("components/staff/expeditor-configurations-dialog.tsx");
    expect(text).not.toMatch(/work_slot_code \? ` \(\$\{expeditor\.work_slot_code\}\)`/);
  });

  it("slot config dialog title uses picker title helper", () => {
    const text = src("components/work-slots/slot-workplace-config-dialog.tsx");
    expect(text).toMatch(/workSlotPickerTitle/);
    expect(text).not.toMatch(/\$\{titleBase\}: \$\{slot\.slot_code\}/);
  });

  it("slot mobile config row uses picker title helper", () => {
    const text = src("components/work-slots/slot-workplace-config-dialog.tsx");
    expect(text).toMatch(/fio: workSlotPickerTitle\(slot\)/);
    expect(text).not.toMatch(/fio: slot\.label \?\? slot\.slot_code/);
  });

  it("assign-user picker shows staff name and keeps code in search only", () => {
    const text = src("components/work-slots/assign-user-dialog.tsx");
    expect(text).toMatch(/\$\{u\.fio\} \$\{u\.code/);
    expect(text).not.toMatch(/\{u\.code \? \(/);
    expect(text).not.toMatch(/\{selectedStaff\?\.code \? \(/);
  });

  it("skladchik page is not admin-only", () => {
    const text = src("app/(dashboard)/settings/spravochnik/skladchik/page.tsx");
    expect(text).not.toMatch(/role !== "admin"/);
    expect(text).toMatch(/SkladchikWorkspace/);
  });

  it("consignment bulk proposal shows agent name without code beside it", () => {
    const dialog = src("components/staff/consignment-limits/consignment-limit-bulk-dialog.tsx");
    const table = src("components/staff/consignment-limits/consignment-limit-bulk-table.tsx");
    expect(dialog).not.toMatch(/r\.code \? <span/);
    expect(table).not.toMatch(/r\.code \? <span/);
    expect(table).toMatch(/\{r\.name\}/);
  });

  it("skladchik and operator edit titles use staff name, not login", () => {
    expect(src("components/staff/skladchik-workspace.tsx")).not.toMatch(
      /Редактирование — \{row\.login\}/
    );
    expect(src("components/staff/operators-workspace.tsx")).not.toMatch(
      /Редактирование — \{row\.login\}/
    );
    expect(src("components/staff/skladchik-workspace.tsx")).toMatch(
      /staffPickerDisplayName\(row\)/
    );
    expect(src("components/staff/operators-workspace.tsx")).toMatch(
      /staffPickerDisplayName\(row\)/
    );
  });

  it("staff manage supervisor picker shows FIO without login", () => {
    const text = src("components/staff/staff-manage-view.tsx");
    expect(text).not.toMatch(/\{u\.fio\} \(\{u\.login\}\)/);
    expect(text).toMatch(/staffPickerDisplayName/);
  });

  it("slot filial ustuni katalog nomini ko‘rsatadi", () => {
    expect(src("components/work-slots/work-slots-list-table.tsx")).toMatch(
      /formatSlotBranches\(slot, opts\.branchLookup\)/
    );
    expect(src("components/work-slots/work-slot-detail.tsx")).toMatch(
      /formatSlotBranches\(slot, branchLookup\)/
    );
  });
});
