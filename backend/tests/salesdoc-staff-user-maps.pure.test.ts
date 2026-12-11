import { describe, expect, it } from "vitest";
import {
  areSameSalesDocPersonName,
  buildSalesDocAgentExpeditorMaps,
  buildSalesDocAgentSpans,
  extractSalesDocPersonId,
  isSequentialAgentSpans,
  majoritySalesDocStaffIds,
  pickWorkplaceAgentId,
  planSalesDocStaffMerges,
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

  it("Rahmanov va RAXMONOV bir xil odam", () => {
    expect(areSameSalesDocPersonName("Rahmanov Rasul", "RAXMONOV RASUL")).toBe(true);
    expect(areSameSalesDocPersonName("Abdullayev Raxmatillo", "Sagriddinova Azizaxon")).toBe(false);
  });

  it("bir xil ismli SD id lar bitta user ga yig‘iladi", () => {
    const maps = buildSalesDocAgentExpeditorMaps(
      [
        { id: 38, code: "SD-Nam-ag-d0_7", role: "agent", branch: "Namangan", name: "RAXMONOV RASUL" },
        { id: 39, code: "SD-Nam-ag-d0_8", role: "agent", branch: "Namangan", name: "Rahmanov Rasul" }
      ],
      "Namangan"
    );
    expect(maps.agentBySdId.get("d0_7")).toBe(maps.agentBySdId.get("d0_8"));
  });

  it("merge plan keep ni score bo‘yicha tanlaydi", () => {
    expect(
      planSalesDocStaffMerges([
        { id: 38, name: "RAXMONOV RASUL", score: 10 },
        { id: 39, name: "Rahmanov Rasul", score: 100 }
      ])
    ).toEqual([{ keepId: 39, dropIds: [38] }]);
  });
});
