import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("visits FlatReport chrome contract", () => {
  it("visits page redirects to universal-visits VP (wave 6)", () => {
    const src = readFileSync(join(frontendRoot, "app/(dashboard)/reports/visits/page.tsx"), "utf8");
    expect(src).toMatch(/redirect\(/);
    expect(src).toMatch(/\/reports\/universal-visits/);
    expect(src).not.toMatch(/FlatReportPage/);
  });
});
