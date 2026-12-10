import { describe, expect, it } from "vitest";
import {
  buildZpOccupancyRows,
  filterZpLinksForMonth,
  formatZpSheetName,
  type ZpSlotLink,
  type ZpSlotMeta
} from "../src/modules/daily-reports/daily-report.zp.pure";

describe("formatZpSheetName", () => {
  it("dekabr 2026 ni DEKABR_2026 qiladi", () => {
    expect(formatZpSheetName(2026, 12)).toBe("DEKABR_2026");
  });

  it("oktyabr 2026 ni OKTYABR_2026 qiladi", () => {
    expect(formatZpSheetName(2026, 10)).toBe("OKTYABR_2026");
  });
});

describe("filterZpLinksForMonth", () => {
  const from = "2026-11-30T19:00:00.000Z"; // Dec 1 00:00 UZ
  const to = "2026-12-10T10:00:00.000Z";

  it("oydan oldin yopilgan linkni tashlaydi", () => {
    const links: ZpSlotLink[] = [
      {
        slotId: 1,
        slotCode: "PM01",
        slotType: "agent",
        branch: "A",
        userId: 9,
        userName: "Noyabrda ketgan",
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: "2026-11-20T00:00:00.000Z",
        superviseeSlotIds: []
      }
    ];
    expect(filterZpLinksForMonth(links, from, to)).toHaveLength(0);
  });

  it("oy ichida yopilgan va davom etuvchini qoldiradi", () => {
    const links: ZpSlotLink[] = [
      {
        slotId: 1,
        slotCode: "PM01",
        slotType: "agent",
        branch: "A",
        userId: 1,
        userName: "Eski",
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: "2026-12-05T00:00:00.000Z",
        superviseeSlotIds: []
      },
      {
        slotId: 1,
        slotCode: "PM01",
        slotType: "agent",
        branch: "A",
        userId: 2,
        userName: "Yangi",
        startedAt: "2026-12-05T00:00:00.000Z",
        endedAt: null,
        superviseeSlotIds: []
      }
    ];
    const got = filterZpLinksForMonth(links, from, to);
    expect(got.map((l) => l.userName)).toEqual(["Eski", "Yangi"]);
  });
});

describe("buildZpOccupancyRows", () => {
  const slot: ZpSlotMeta = {
    slotId: 1,
    slotCode: "PMAND002",
    slotType: "agent",
    branch: "Andijon",
    superviseeSlotIds: []
  };

  it("yangi tepada kod bilan, eski pastda qizil va kod bo'sh", () => {
    const links: ZpSlotLink[] = [
      {
        ...slot,
        userId: 11,
        userName: "Eski Agent",
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: "2026-10-15T00:00:00.000Z"
      },
      {
        ...slot,
        userId: 22,
        userName: "Yangi Agent",
        startedAt: "2026-10-15T00:00:00.000Z",
        endedAt: null
      }
    ];
    const rows = buildZpOccupancyRows([slot], links);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      slotCode: "PMAND002",
      userName: "Yangi Agent",
      isReplacementLegacy: false,
      showSlotCode: true,
      red: false
    });
    expect(rows[1]).toMatchObject({
      userName: "Eski Agent",
      isReplacementLegacy: true,
      showSlotCode: false,
      red: true
    });
  });

  it("link yo'q bo'lsa bo'sh slot qatorini kod bilan qoldiradi", () => {
    const rows = buildZpOccupancyRows([slot], []);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      slotId: 1,
      slotCode: "PMAND002",
      userId: null,
      userName: "",
      showSlotCode: true,
      red: false,
      isReplacementLegacy: false
    });
  });

  it("slot tartibini slots tartibida saqlaydi", () => {
    const slots: ZpSlotMeta[] = [
      { slotId: 20, slotCode: "B", slotType: "agent", branch: "X", superviseeSlotIds: [] },
      { slotId: 10, slotCode: "A", slotType: "agent", branch: "X", superviseeSlotIds: [] }
    ];
    const rows = buildZpOccupancyRows(slots, [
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
      },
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
      }
    ]);
    expect(rows.map((r) => r.slotCode)).toEqual(["B", "A"]);
  });

  it("SVR slotini ham qator qilib chiqaradi", () => {
    const svr: ZpSlotMeta = {
      slotId: 9,
      slotCode: "SVRAND01",
      slotType: "svr",
      branch: "Andijon",
      superviseeSlotIds: [1, 2]
    };
    const rows = buildZpOccupancyRows(
      [svr],
      [
        {
          ...svr,
          userId: 5,
          userName: "SVR Person",
          startedAt: "2026-10-01T00:00:00.000Z",
          endedAt: null
        }
      ]
    );
    expect(rows[0]?.slotType).toBe("svr");
    expect(rows[0]?.superviseeSlotIds).toEqual([1, 2]);
  });
});
