import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  collectTransferPayloadLines,
  findTransferStockOverflow,
  summarizeTransferDrafts
} from "../components/stock/transfer-amaliyot-drafts.pure";

const frontendRoot = join(__dirname, "..");

describe("transfer drafts survive category switch", () => {
  it("collects positive qty from every category, not only the open one", () => {
    const lines = collectTransferPayloadLines({
      11: { qty: "7", block: "", batch_no: "A1", line_comment: "ichimlik" },
      22: { qty: "3", block: "", batch_no: "", line_comment: "" },
      33: { qty: "0", block: "", batch_no: "", line_comment: "" },
      44: { qty: "", block: "", batch_no: "", line_comment: "" }
    });
    expect(lines).toEqual([
      { product_id: 11, qty: 7, batch_no: "A1", comment: "ichimlik" },
      { product_id: 22, qty: 3, batch_no: null, comment: null }
    ]);
  });

  it("keeps the first category total after another category is filled", () => {
    const summary = summarizeTransferDrafts({
      11: { qty: "7", block: "", batch_no: "", line_comment: "" },
      22: { qty: "3", block: "", batch_no: "", line_comment: "" }
    });
    expect(summary.linesWithQty).toBe(2);
    expect(summary.sumQty).toBe(10);
  });

  it("flags a line whose qty is above available stock", () => {
    const overflow = findTransferStockOverflow(
      [{ product_id: 11, qty: 7 }],
      new Map([[11, 6]])
    );
    expect(overflow).toEqual({ product_id: 11, qty: 7, available: 6 });
  });

  it("flags overflow on a later category line after the first line fits", () => {
    const overflow = findTransferStockOverflow(
      [
        { product_id: 11, qty: 2 },
        { product_id: 22, qty: 9 }
      ],
      new Map([
        [11, 6],
        [22, 4]
      ])
    );
    expect(overflow).toEqual({ product_id: 22, qty: 9, available: 4 });
  });

  it("does not wipe drafts when the category product list reloads", () => {
    const src = readFileSync(
      join(frontendRoot, "components/stock/transfer-amaliyot-workspace.tsx"),
      "utf8"
    );
    expect(src).not.toMatch(/setProducts\(list\);\s*setDrafts\(\{\}\);/);
    expect(src).toMatch(/collectTransferPayloadLines\(drafts\)/);
  });
});
