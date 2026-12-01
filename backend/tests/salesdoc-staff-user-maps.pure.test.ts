import { describe, expect, it } from "vitest";
import {
  buildSalesDocAgentExpeditorMaps,
  buildSalesDocAgentSpans,
  extractSalesDocPersonId,
  isSequentialAgentSpans,
  majoritySalesDocStaffIds,
  pickWorkplaceAgentId,
  salesDocBranchKey
} from "../src/modules/payments/salesdoc-staff-user-maps.pure";

describe("salesdoc-staff-user-maps", () => {
  it("code dan d0_ id va filial kalitini ajratadi", () => {
    expect(extractSalesDocPersonId("SD-And-ag-d0_14")).toBe("d0_14");
    expect(salesDocBranchKey("SD-Nam-ag-d0_8")).toBe("nam");
    expect(salesDocBranchKey("Namangan")).toBe("nam");
  });

  it("bir xil d0_ Andijon/Namangan ni aralashtirmaydi", () => {
    const maps = buildSalesDocAgentExpeditorMaps(
      [
        { id: 14, code: "SD-And-ag-d0_8", role: "agent", branch: "Andijon" },
        { id: 39, code: "SD-Nam-ag-d0_8", role: "agent", branch: "Namangan" },
        { id: 20, code: "SD-And-ex-d0_1", role: "expeditor", branch: "Andijon" },
        { id: 50, code: "SD-Nam-ex-d0_1", role: "expeditor", branch: "Namangan" }
      ],
      "Namangan"
    );
    expect(maps.agentBySdId.get("d0_8")).toBe(39);
    expect(maps.expeditorBySdId.get("d0_1")).toBe(50);
  });

  it("majority line lardan agent/exp tanlaydi", () => {
    expect(
      majoritySalesDocStaffIds([
        { agentId: "d0_14", expId: "d0_1" },
        { agentId: "d0_14", expId: "d0_1" },
        { agentId: "d0_2", expId: "d0_4" }
      ])
    ).toEqual({ agentSdId: "d0_14", expSdId: "d0_1" });
  });

  it("ketma-ket agentlarda ish joyi oxirgi agentga", () => {
    const spans = buildSalesDocAgentSpans([
      { agentId: 38, day: "2025-06-11" },
      { agentId: 39, day: "2025-09-06" },
      { agentId: 39, day: "2026-11-28" }
    ]);
    expect(isSequentialAgentSpans(spans)).toBe(true);
    expect(pickWorkplaceAgentId(spans)).toBe(39);
  });

  it("kesishgan agent oralig‘ida sequential emas", () => {
    const spans = buildSalesDocAgentSpans([
      { agentId: 1, day: "2025-01-01" },
      { agentId: 1, day: "2025-06-01" },
      { agentId: 2, day: "2025-03-01" },
      { agentId: 2, day: "2025-08-01" }
    ]);
    expect(isSequentialAgentSpans(spans)).toBe(false);
  });
});
