import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const specialized = readFileSync(
  join(here, "../src/modules/reports/reports.route.specialized.ts"),
  "utf8"
);

describe("tare / feedback / nr report routes", () => {
  it.each([
    ["tare", "registerTareReportRoutes"],
    ["feedback", "registerFeedbackReportRoutes"],
    ["nr", "registerNrReportRoutes"]
  ] as const)("%s registers list + filter-options + export", (slug, registerName) => {
    const src = readFileSync(
      join(here, `../src/modules/reports/reports.route.${slug}.ts`),
      "utf8"
    );
    expect(src).toContain(`/api/:slug/reports/${slug}`);
    expect(src).toContain(`/api/:slug/reports/${slug}/filter-options`);
    expect(src).toContain(`/api/:slug/reports/${slug}/export`);
    expect(specialized).toContain(registerName);
  });
});
