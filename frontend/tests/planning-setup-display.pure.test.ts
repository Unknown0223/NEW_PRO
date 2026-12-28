import { describe, expect, it } from "vitest";
import {
  computeMetricColumnWidths,
  formatNumber,
  parsePlanningNumber,
  planningCodeLabel,
  planningRowClass
} from "../components/plans/setup/planning-utils";
import { numericValue } from "../components/plans/setup/planning-cells";

describe("planning number display", () => {
  it("groups thousands for imported plain values", () => {
    expect(formatNumber("30000000").replace(/\s/g, " ")).toBe("30 000 000");
  });

  it("keeps the full value when a manual entry already has thousand spaces", () => {
    expect(formatNumber("30 000 000").replace(/\s/g, " ")).toBe("30 000 000");
    expect(parsePlanningNumber("30 000 000")).toBe(30000000);
    expect(numericValue("30 000 000")).toBe(30000000);
  });

  it("parses ru-RU non-breaking spaces", () => {
    expect(formatNumber("30\u00a0000\u00a0000").replace(/\s/g, " ")).toBe("30 000 000");
  });

  it("widens the KPI column for a full grouped manual value", () => {
    const widths = computeMetricColumnWidths({
      groups: [{ id: 1, metrics: ["Сумма"] }],
      employees: [
        {
          id: 10,
          name: "Agent",
          code: "PMFAR001",
          role: "agent",
          parent_id: 5
        }
      ],
      kpiTargets: [
        {
          id: 99,
          plan_id: 7,
          user_id: 10,
          cost: "0",
          count: "0",
          volume: "0",
          acb: "0",
          order_count: 0
        }
      ],
      plans: [{ id: 7, kpi_group_id: 1 }],
      localValues: { "99:cost": "30 000 000" }
    });
    expect(widths["1:Сумма"]).toBeGreaterThan(90);
  });
});

describe("planning identity and colors", () => {
  it("shows the smart code in its own column", () => {
    expect(planningCodeLabel("PMFAR008")).toBe("PMFAR008");
    expect(planningCodeLabel(null)).toBe("—");
    expect(planningCodeLabel("  ")).toBe("—");
  });

  it("paints filial, SVR and agent rows with different classes", () => {
    const filial = planningRowClass("branch");
    const svr = planningRowClass("supervisor");
    const agent = planningRowClass("agent");
    expect(filial).not.toBe(svr);
    expect(svr).not.toBe(agent);
    expect(filial).not.toBe(agent);
  });
});
