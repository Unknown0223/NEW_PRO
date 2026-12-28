/** Pure — Phase 3: haqiqiy train/held-out savollar, sizib chiqish yo‘q. */
import { describe, expect, it } from "vitest";
import { ALL_INTENT_NAMES } from "../src/modules/ai/ai.intent";
import { loadHeldoutRows, loadTrainRows, normalizeQuestion } from "../src/modules/ai/ai.intent.dataset";

describe("intent dataset — train va held-out", () => {
  it("train o‘nlab-yuzlab haqiqiy savol, held-out alohida", () => {
    const train = loadTrainRows();
    const held = loadHeldoutRows();
    expect(train.length).toBeGreaterThanOrEqual(80);
    expect(train.length).toBeLessThanOrEqual(800);
    expect(held.length).toBeGreaterThanOrEqual(40);
    expect(held.length).toBeLessThan(train.length);
  });

  it("held-out savollar train ga kirmaydi", () => {
    const trainKeys = new Set(loadTrainRows().map((row) => normalizeQuestion(row.q)));
    for (const row of loadHeldoutRows()) {
      expect(trainKeys.has(normalizeQuestion(row.q))).toBe(false);
    }
  });

  it("har bir qator katalog intentiga bog‘langan", () => {
    const known = new Set(ALL_INTENT_NAMES);
    for (const row of [...loadTrainRows(), ...loadHeldoutRows()]) {
      expect(known.has(row.intent)).toBe(true);
      expect(row.q.trim().length).toBeGreaterThanOrEqual(2);
    }
  });

  it("held-out katalogning asosiy mavzularini qamrab oladi", () => {
    const intents = new Set(loadHeldoutRows().map((row) => row.intent));
    for (const need of [
      "sales.summary",
      "finance.receivables",
      "stock.balances",
      "tabel.list",
      "branch.stats",
      "dashboard.finance",
      "inventory.turnover",
      "clients.list",
      "orders.list",
      "write.set_price"
    ]) {
      expect(intents.has(need)).toBe(true);
    }
  });
});
