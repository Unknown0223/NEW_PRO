import { describe, expect, it } from "vitest";
import type { PivotConfig } from "@salec/pivot-engine";
import {
  applyPivotLayoutSelection,
  buildClassicPivotConfig,
  layoutSelectionFromConfig
} from "../lib/pivot-layout-apply";

function flatConfig(): PivotConfig {
  return {
    rows: ["occurred_at", "amount"],
    columns: [],
    values: [],
    reportFilters: [],
    filters: [],
    options: {
      layoutForm: "flat",
      compactMode: false,
      showGrandTotal: false,
      showSubtotals: false,
      showColumnTotals: false,
      drillDown: false
    }
  };
}

describe("pivot layout selection", () => {
  const available = new Set(["agent_name", "cash_desk", "amount", "occurred_at"]);

  it("reads the current form instead of always tabular", () => {
    const classic = buildClassicPivotConfig(flatConfig(), available, ["agent_name"], {
      fieldId: "amount",
      aggregation: "SUM",
      label: "СУММА"
    });
    const applied = applyPivotLayoutSelection(flatConfig(), {
      layoutForm: "classic",
      grandTotals: "both",
      subtotals: "rows"
    }, flatConfig(), classic);
    expect(applied.options.layoutForm).toBe("classic");
    expect(applied.options.compactMode).toBe(false);
    expect(applied.values[0]?.fieldId).toBe("amount");
    expect(layoutSelectionFromConfig(applied).layoutForm).toBe("classic");
  });

  it("marks compact and keeps a flat column order when staying tabular", () => {
    const compact = applyPivotLayoutSelection(undefined, {
      layoutForm: "compact",
      grandTotals: "none",
      subtotals: "none"
    }, flatConfig(), buildClassicPivotConfig(undefined, available, ["cash_desk"], {
      fieldId: "amount",
      aggregation: "SUM"
    }));
    expect(compact.options.layoutForm).toBe("compact");
    expect(compact.options.compactMode).toBe(true);

    const stayed = applyPivotLayoutSelection(flatConfig(), {
      layoutForm: "flat",
      grandTotals: "rows",
      subtotals: "none"
    }, { ...flatConfig(), rows: ["agent_name"] }, flatConfig());
    expect(stayed.rows).toEqual(["occurred_at", "amount"]);
    expect(stayed.options.layoutForm).toBe("flat");
    expect(stayed.options.showGrandTotal).toBe(true);
  });
});
