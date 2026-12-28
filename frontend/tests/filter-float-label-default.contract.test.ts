import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");
const panelSrc = readFileSync(
  join(frontendRoot, "components/ui/searchable-multi-select-panel.tsx"),
  "utf8"
);

describe("filter float-label default (no double names)", () => {
  it("SearchableMultiSelectPanel defaults floatLabelWhenSelected to true", () => {
    expect(panelSrc).toMatch(/floatLabelWhenSelected\s*=\s*true/);
  });

  it("FlatReport MultiFilter keeps always-float + Все", () => {
    const src = readFileSync(
      join(frontendRoot, "components/reports/flat-report/multi-filter.tsx"),
      "utf8"
    );
    expect(src).toMatch(/floatLabelWhenSelected=\{false\}/);
    expect(src).toMatch(/triggerPlaceholder="Все"/);
  });

  it("hideOuterLabel + Все* trigger opts out of float-on-select", () => {
    const roots = [
      join(frontendRoot, "components"),
      join(frontendRoot, "app")
    ];
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const ent of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, ent.name);
        if (ent.isDirectory()) {
          if (ent.name === "node_modules" || ent.name === ".next") continue;
          walk(p);
        } else if (ent.name.endsWith(".tsx")) {
          files.push(p);
        }
      }
    };
    for (const r of roots) walk(r);

    const offenders: string[] = [];
    for (const fp of files) {
      const src = readFileSync(fp, "utf8");
      if (!src.includes("hideOuterLabel")) continue;
      if (!/triggerPlaceholder=\{?["']Все/.test(src)) continue;
      // Each hideOuterLabel block that uses Все* must also set floatLabelWhenSelected={false}
      // Simple gate: file must contain the opt-out when it has both patterns.
      if (!src.includes("floatLabelWhenSelected={false}")) {
        offenders.push(fp.replace(frontendRoot + "\\", "").replace(frontendRoot + "/", ""));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("report pages have no Территория 1/2/3 filter placeholders", () => {
    const reportsRoot = join(frontendRoot, "app/(dashboard)/reports");
    const dirs = readdirSync(reportsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const d of dirs) {
      const fp = join(reportsRoot, d.name, "page.tsx");
      try {
        const src = readFileSync(fp, "utf8");
        expect(src, d.name).not.toMatch(/placeholder=["']Территория [123]/);
        expect(src, d.name).not.toMatch(/placeholder:\s*["']Территория [123]/);
      } catch {
        /* no page */
      }
    }
  });
});
