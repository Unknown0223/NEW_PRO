import { describe, expect, it } from "vitest";
import {
  buildSalesDocAgentExpeditorMaps,
  extractSalesDocPersonId,
  majoritySalesDocStaffIds
} from "../src/modules/payments/salesdoc-staff-user-maps.pure";

describe("salesdoc-staff-user-maps", () => {
  it("code dan d0_ id ajratadi", () => {
    expect(extractSalesDocPersonId("SD-And-ag-d0_14")).toBe("d0_14");
    expect(extractSalesDocPersonId("SD-And-ex-d0_1")).toBe("d0_1");
  });

  it("agent va ekspeditor bir xil d0_ bo‘lsa aralashmaydi", () => {
    const maps = buildSalesDocAgentExpeditorMaps([
      { id: 10, code: "SD-And-ag-d0_1", role: "agent" },
      { id: 20, code: "SD-And-ex-d0_1", role: "expeditor" }
    ]);
    expect(maps.agentBySdId.get("d0_1")).toBe(10);
    expect(maps.expeditorBySdId.get("d0_1")).toBe(20);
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
});
