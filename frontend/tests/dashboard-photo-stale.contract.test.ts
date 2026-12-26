import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");

function src(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

describe("dashboard photo queries refresh after sync", () => {
  it("supervisor snapshot uses live stale and window focus", () => {
    const text = src("components/dashboard/dashboard-home.tsx");
    expect(text).toContain("staleTime: STALE.live");
    expect(text).toContain("refetchOnWindowFocus: true");
  });

  it("photo feed uses live stale and window focus", () => {
    const text = src("components/dashboard/supervisor/pro/supervisor-photo-pro-page.tsx");
    expect(text).toContain("staleTime: STALE.live");
    expect(text).toContain("refetchOnWindowFocus: true");
  });

  it("reports photo workspace uses live stale and window focus", () => {
    const text = src("components/reports/photo/photo-report-workspace.tsx");
    expect(text).toContain("staleTime: STALE.live");
    expect(text).toContain("refetchOnWindowFocus: true");
  });
});
