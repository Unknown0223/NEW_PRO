import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("tare / feedback / nr FlatReport pages", () => {
  it.each([
    ["tare", "reports.po_taram.export", "apiPath: \"tare\""],
    ["feedback", "reports.obratnoy_svyazi.export", "apiPath: \"feedback\""],
    ["nr", "reports.nr.export", "apiPath: \"nr\""]
  ] as const)("%s uses FlatReportPage with export permission", (slug, exportPerm, apiPath) => {
    const src = readFileSync(
      join(frontendRoot, `app/(dashboard)/reports/${slug}/page.tsx`),
      "utf8"
    );
    expect(src).toMatch(/FlatReportPage/);
    expect(src).toContain(exportPerm);
    expect(src).toContain(apiPath);
  });
});
