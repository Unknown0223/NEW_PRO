import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F1 picker labels hide codes when a name exists", () => {
  it("payment method currency column and picker show catalog name, not name (code)", () => {
    const text = src("components/settings/finance-payment-methods-settings.tsx");
    expect(text).not.toMatch(/\$\{c\.name\} \(\$\{c\.code\}\)/);
    expect(text).not.toMatch(/\{c\.name\} \(\{c\.code\}\)/);
    expect(text).toMatch(/catalogPickerTitle/);
  });

  it("spravochnik user list shows name without login parentheses", () => {
    const text = src("app/(dashboard)/settings/spravochnik/page.tsx");
    expect(text).not.toMatch(/\{u\.name\} \(\{u\.login\}\)/);
    expect(text).toMatch(/staffPickerDisplayName/);
  });

  it("branch user picker shows name without login parentheses", () => {
    const text = src("app/(dashboard)/settings/branches/page.tsx");
    expect(text).not.toMatch(/\(\{u\.login\}\)/);
    expect(text).toMatch(/staffPickerDisplayName/);
  });
});
