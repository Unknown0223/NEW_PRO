import { describe, expect, it } from "vitest";
import {
  buildZpOccupancyRows,
  formatZpSheetName,
  type ZpSlotLink
} from "../src/modules/daily-reports/daily-report.zp.pure";

describe("formatZpSheetName", () => {
  it("dekabr 2026 ni DEKABR_2026 qiladi", () => {
    expect(formatZpSheetName(2026, 12)).toBe("DEKABR_2026");
  });

  it("oktyabr 2026 ni OKTYABR_2026 qiladi", () => {
    expect(formatZpSheetName(2026, 10)).toBe("OKTYABR_2026");
  });
});

describe("buildZpOccupancyRows", () => {
  const base: ZpSlotLink[] = [
    {
      slotId: 1,
      slotCode: "PMAND002",
      slotType: "agent",
      branch: "Andijon",
      userId: 11,
      userName: "Eski Agent",
      startedAt: "2026-10-01T00:00:00.000Z",
      endedAt: "2026-10-15T00:00:00.000Z",
      superviseeSlotIds: []
    },
    {
      slotId: 1,
      slotCode: "PMAND002",
      slotType: "agent",
      branch: "Andijon",
      userId: 22,
      userName: "Yangi Agent",
      startedAt: "2026-10-15T00:00:00.000Z",
      endedAt: null,
      superviseeSlotIds: []
    }
  ];

  it("yangi tepada kod bilan, eski pastda qizil va kod bo'sh", () => {
    const rows = buildZpOccupancyRows(base);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      slotCode: "PMAND002",
      userName: "Yangi Agent",
      isReplacementLegacy: false,
      showSlotCode: true,
      red: false
    });
    expect(rows[1]).toMatchObject({
      slotCode: "PMAND002",
      userName: "Eski Agent",
      isReplacementLegacy: true,
      showSlotCode: false,
      red: true
    });
  });

  it("slot tartibini kirish tartibida saqlaydi (sort_order)", () => {
    const rows = buildZpOccupancyRows([
      {
        slotId: 20,
        slotCode: "B",
        slotType: "agent",
        branch: "X",
        userId: 2,
        userName: "Ikki",
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: null,
        superviseeSlotIds: []
      },
      {
        slotId: 10,
        slotCode: "A",
        slotType: "agent",
        branch: "X",
        userId: 1,
        userName: "Bir",
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: null,
        superviseeSlotIds: []
      }
    ]);
    expect(rows.map((r) => r.slotCode)).toEqual(["B", "A"]);
  });

  it("SVR slotini ham qator qilib chiqaradi", () => {
    const rows = buildZpOccupancyRows([
      {
        slotId: 9,
        slotCode: "SVRAND01",
        slotType: "svr",
        branch: "Andijon",
        userId: 5,
        userName: "SVR Person",
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: null,
        superviseeSlotIds: [1, 2]
      }
    ]);
    expect(rows[0]?.slotType).toBe("svr");
    expect(rows[0]?.superviseeSlotIds).toEqual([1, 2]);
  });
});
