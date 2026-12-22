import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("slot expeditor rules picker contract", () => {
  const src = readFileSync(
    join(frontendRoot, "components/work-slots/slot-expeditor-rules-editor.tsx"),
    "utf8"
  );

  it("does not call missing /agents/meta picker routes", () => {
    expect(src).not.toMatch(/\/agents\/meta\//);
  });

  it("loads trade directions from the catalog and shows names", () => {
    expect(src).toMatch(/\/trade-directions|useActiveTradeDirectionsCatalog/);
    expect(src).toMatch(/tradeDirectionFilterLabels|useActiveTradeDirectionsCatalog/);
  });

  it("loads territories from an existing staff filter endpoint", () => {
    expect(src).toMatch(/\/agents\/filter-options/);
  });
});
