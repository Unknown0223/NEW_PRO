import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const backendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(backendRoot, rel), "utf8");
}

describe("F3 labels prefer names over stored codes", () => {
  it("sales channel label helper uses display name", () => {
    const text = src("src/modules/sales-directions/sales-directions.labels.ts");
    const fn = text.slice(text.indexOf("export async function listActiveSalesChannelLabels"));
    expect(fn).toMatch(/tradeDirectionDisplayFromRef\(r, salesRefStoredValue\(r\)\)/);
  });

  it("client references fallback sales labels use display name", () => {
    const text = src("src/modules/clients/clients.references.ts");
    expect(text).toMatch(/dbSalesLabels[\s\S]*tradeDirectionDisplayFromRef/);
  });

  it("balance mappers prefer catalog direction name", () => {
    const text = src("src/modules/client-balances/client-balances.mappers.ts");
    expect(text).toMatch(/tradeDirectionDisplayFromRef/);
    expect(text).not.toMatch(
      /\(ag\?\.trade_direction && String\(ag\.trade_direction\)\.trim\(\)\) \|\|\s*ag\?\.trade_direction_row\?\.name/
    );
  });

  it("client references sales_channels list uses display names", () => {
    const text = src("src/modules/clients/clients.references.ts");
    const block = text.slice(text.indexOf("sales_channels:"), text.indexOf("product_category_refs:"));
    expect(block).toMatch(/dbSalesLabels/);
    expect(block).not.toMatch(/clientRows\.map\(\(r\) => r\.sales_channel\)/);
  });
});
