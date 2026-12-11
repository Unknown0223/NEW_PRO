import { describe, expect, it } from "vitest";
import {
  UNIVERSAL_SALES_DATASET_CAP,
  UNIVERSAL_SALES_PIVOT_FIELDS
} from "../src/modules/reports/universal-sales-report.dataset";

const STARTER_FIELD_IDS = [
  "order_id",
  "order_status",
  "product_name",
  "sku",
  "category_name",
  "client_name",
  "client_category",
  "agent_name",
  "qty",
  "volume_m3",
  "line_total",
  "created_at",
  "shipped_at"
] as const;

describe("universal-sales pivot dataset fields", () => {
  it("pivot fields match design starter ids", () => {
    expect(UNIVERSAL_SALES_PIVOT_FIELDS.map((f) => f.id)).toEqual([...STARTER_FIELD_IDS]);
    expect(UNIVERSAL_SALES_PIVOT_FIELDS.find((f) => f.id === "qty")?.dataType).toBe("number");
  });

  it("dataset cap is 5000", () => {
    expect(UNIVERSAL_SALES_DATASET_CAP).toBe(5000);
  });
});