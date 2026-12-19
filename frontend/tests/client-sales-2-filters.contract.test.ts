import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reportParams, type Cs2Draft } from "@/components/reports/client-sales-2/types";

const root = join(__dirname, "..", "components/reports/client-sales-2");
const read = (f: string) => readFileSync(join(root, f), "utf8");

describe("client-sales-2 filters parity contract", () => {
  it("filters bar has min/max sum and brand/tag multis", () => {
    const src = read("filters-bar.tsx");
    expect(src).toMatch(/placeholder="Мин\. сумма"/);
    expect(src).toMatch(/placeholder="Макс\. сумма"/);
    expect(src).toMatch(/placeholder="Бренд"/);
    expect(src).toMatch(/placeholder="Теги клиента"/);
    expect(src).toMatch(/sum_from/);
    expect(src).toMatch(/sum_to/);
    expect(src).toMatch(/brand_ids/);
    expect(src).toMatch(/client_tag_ids/);
  });

  it("hides brand/tag multis when options are empty", () => {
    const src = read("filters-bar.tsx");
    expect(src).toMatch(/brandItems\.length > 0/);
    expect(src).toMatch(/tagItems\.length > 0/);
  });

  it("workspace resets new fields and renders AKB cards from category_summary", () => {
    const src = read("workspace.tsx");
    expect(src).toMatch(/sum_from: ""/);
    expect(src).toMatch(/brand_ids: \[\]/);
    expect(src).toMatch(/client_tag_ids: \[\]/);
    expect(src).toMatch(/Cs2CategoryCards/);
    expect(read("category-cards.tsx")).toMatch(/categoryCards/);
  });

  it("reportParams serialises sum range, brand and tag ids", () => {
    const draft = {
      date_type: "order_date", from: "2026-11-01", to: "2026-11-30", statuses: [], category_ids: [], product_ids: [],
      product_group_ids: [], segment_ids: [], day_visit_iso: [], agent_ids: [], price_types: [], order_type: "order",
      consignment_mode: "all", client_categories: [], territory_1_list: [], territory_2_list: [], territory_3_list: [],
      client_activity: "active", search: "", sum_from: "1000", sum_to: "", brand_ids: ["1", "2"], client_tag_ids: ["5"],
      page: 1, limit: 50
    } satisfies Cs2Draft;
    const p = reportParams(draft);
    expect(p.get("sum_from")).toBe("1000");
    expect(p.has("sum_to")).toBe(false);
    expect(p.get("brand_ids")).toBe("1,2");
    expect(p.get("client_tag_ids")).toBe("5");
  });
});
