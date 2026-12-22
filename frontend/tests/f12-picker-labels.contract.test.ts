import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { accessModalUserPrimaryLine } from "../components/access/access-workspace.shared";
import { formatTerritoryAssigneeSubtitle } from "../components/access/access-user-detail/access-user-detail.types";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F12 picker labels hide codes and logins when a name exists", () => {
  it("access modal primary line is name only", () => {
    expect(
      accessModalUserPrimaryLine({
        id: 1,
        login: "agent1",
        full_name: "Ali Valiyev",
        role: "agent",
        status: "active",
        operations_count: 0,
        branch: "Andijon",
        code: "AG1"
      })
    ).toBe("Valiyev Ali");
  });

  it("access attach modal title is name only", () => {
    expect(
      formatTerritoryAssigneeSubtitle({
        id: 1,
        login: "agent1",
        full_name: "Ali Valiyev",
        code: "AG1",
        role: "agent",
        status: "active",
        branch: "Andijon",
        supervisor_user_id: null
      })
    ).toBe("Valiyev Ali");
  });

  it("access sidebar shows name first, login stays in search", () => {
    const text = src("components/access/access-users-sidebar.tsx");
    expect(text).toMatch(/staffPickerDisplayName/);
    expect(text).not.toMatch(/>\{r\.login\}<\/div>/);
    expect(text).toMatch(/Поиск: логин, имя, код/);
  });

  it("share dialog and mobile-app settings hide login under the name", () => {
    const share = src("components/reports/share-pivot-report-dialog.tsx");
    const mobile = src("app/(dashboard)/settings/mobile-app/page.tsx");
    expect(share).not.toMatch(/\{c\.login\}/);
    expect(share).toMatch(/c\.login\.toLowerCase\(\)\.includes/);
    expect(mobile).not.toMatch(/\{u\.login\}/);
    expect(mobile).toMatch(/staffPickerDisplayName/);
  });

  it("login alerts table, detail and excel use names", () => {
    const list = src("components/security/login-alerts-workspace.tsx");
    const detail = src("components/security/login-alert-detail-dialog.tsx");
    expect(list).not.toMatch(/\$\{u\.name\} \(\$\{u\.login\}\)/);
    expect(list).toMatch(/staffPickerDisplayName/);
    expect(detail).not.toMatch(/\$\{e\.user\.name\} \(\$\{e\.user\.login\}\)/);
    expect(detail).not.toMatch(/· \{u\.login\} ·/);
    expect(detail).toMatch(/staffPickerDisplayName/);
  });

  it("access dimension attach modal hides stored keys under names", () => {
    const text = src("components/access/access-user-detail/access-user-detail-modals.tsx");
    expect(text).not.toMatch(/item\.key !== item\.label/);
    expect(text).toMatch(/\{item\.label\}/);
  });

  it("settings audit journal shows actor name", () => {
    const text = src("app/(dashboard)/settings/audit/page.tsx");
    expect(text).toMatch(/actor_name/);
    expect(text).toMatch(/staffPickerDisplayName/);
    expect(text).not.toMatch(/\{row\.actor_login \?\? "—"\}/);
  });

  it("role-link picker stays name-only and access history filter stays name-first", () => {
    expect(src("components/role-link-picker/role-link-users-modal.tsx")).toMatch(/staffPickerDisplayName/);
    const history = src("components/access/access-history-workspace.tsx");
    expect(history).toMatch(/const base = name \|\| login/);
    expect(history).toMatch(/searchText: \[base, login, code\]/);
  });
});
