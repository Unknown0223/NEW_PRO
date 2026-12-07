import { describe, expect, it } from "vitest";
import {
  applyDailyReportPatch,
  buildKassaSheet,
  buildSalesSheet,
  isCashPaymentType,
  maskDailyReportSettings,
  parseDailyReportSettings,
  reportBusinessDate,
  shouldSendReport,
  tashkentDayRange
} from "../src/modules/daily-reports/daily-report.pure";

describe("kunlik hisobot kuni", () => {
  it("dushanba 09:00 da shanba kunini yuboradi", () => {
    const now = new Date("2026-12-07T04:00:00.000Z");
    expect(reportBusinessDate(now)).toBe("2026-12-05");
    expect(
      shouldSendReport({ now, timeHm: "09:00", lastBusinessDate: "" })
    ).toEqual({ send: true, businessDate: "2026-12-05" });
  });

  it("seshanba kechagi ish kunini oladi", () => {
    const now = new Date("2026-12-08T04:07:00.000Z");
    expect(reportBusinessDate(now)).toBe("2026-12-07");
    expect(shouldSendReport({ now, timeHm: "09:00", lastBusinessDate: "" }).send).toBe(true);
  });

  it("yakshanba yubormaydi", () => {
    const now = new Date("2026-12-06T04:00:00.000Z");
    expect(reportBusinessDate(now)).toBeNull();
    expect(shouldSendReport({ now, timeHm: "09:00", lastBusinessDate: "" }).send).toBe(false);
  });

  it("shu ish kuni allaqachon yuborilgan bo'lsa qayta yubormaydi", () => {
    const now = new Date("2026-12-07T04:03:00.000Z");
    expect(
      shouldSendReport({ now, timeHm: "09:00", lastBusinessDate: "2026-12-05" }).send
    ).toBe(false);
  });

  it("vaqt oynasidan tashqarida yubormaydi", () => {
    const now = new Date("2026-12-07T04:20:00.000Z");
    expect(shouldSendReport({ now, timeHm: "09:00", lastBusinessDate: "" }).send).toBe(false);
  });

  it("09:09 da yuboradi, 09:10 da yo'q", () => {
    const inside = new Date("2026-12-07T04:09:00.000Z");
    const edge = new Date("2026-12-07T04:10:00.000Z");
    expect(shouldSendReport({ now: inside, timeHm: "09:00", lastBusinessDate: "" }).send).toBe(true);
    expect(shouldSendReport({ now: edge, timeHm: "09:00", lastBusinessDate: "" }).send).toBe(false);
  });

  it("shanba juma kunini oladi", () => {
    const now = new Date("2026-12-05T04:00:00.000Z");
    expect(reportBusinessDate(now)).toBe("2026-12-04");
  });

  it("Toshkent kuni UTC chegarasini to'g'ri oladi", () => {
    const range = tashkentDayRange("2026-12-05");
    expect(range.from.toISOString()).toBe("2026-12-04T19:00:00.000Z");
    expect(range.to.toISOString()).toBe("2026-12-05T19:00:00.000Z");
  });
});

describe("kassa varaqasi", () => {
  it("naqdni ajratadi, bo'sh filialni tashlaydi va jami yig'adi", () => {
    const sheet = buildKassaSheet({
      branchOrder: ["Andijon", "Qoqon", "Xorazm", "Navoiy"],
      kirim: [
        { branch: "Andijon", amount: 5_624_300 },
        { branch: "Xorazm", amount: 3_748_800 }
      ],
      naxt: [
        { branch: "Andijon", amount: 5_624_300 },
        { branch: "Xorazm", amount: 1_094_800 }
      ],
      debt: [
        { branch: "Andijon", amount: 173_428_580 },
        { branch: "Qoqon", amount: 84_262_500 },
        { branch: "Xorazm", amount: 66_667_970 }
      ]
    });
    expect(sheet.rows.map((r) => r.branch)).toEqual(["Andijon", "Qoqon", "Xorazm"]);
    expect(sheet.rows[1]).toMatchObject({ kirim: null, naxt: null, debt: 84_262_500 });
    expect(sheet.rows[2]).toMatchObject({ kirim: 3_748_800, naxt: 1_094_800 });
    expect(sheet.totals).toEqual({
      kirim: 9_373_100,
      naxt: 6_719_100,
      debt: 324_359_050
    });
  });
});

describe("savdo varaqasi", () => {
  it("faqat yetkazilgan sof donani konsignatsiya belgisi bo'yicha ajratadi", () => {
    const sheet = buildSalesSheet({
      branchOrder: ["Andijon", "Guliston"],
      sales: [
        { branch: "Andijon", amount: 1_000_000 },
        { branch: "Guliston", amount: 200_000 }
      ],
      refunds: [{ branch: "Guliston", amount: 50_000 }],
      kirim: [{ branch: "Andijon", amount: 1_559_800 }],
      pieces: [
        { branch: "Andijon", category: "SOF", consignment: false, soldQty: 12, returnedQty: 0, sortOrder: 1 },
        { branch: "Andijon", category: "SOF", consignment: true, soldQty: 16, returnedQty: 3, sortOrder: 1 },
        { branch: "Guliston", category: "Maska", consignment: false, soldQty: 20, returnedQty: 20, sortOrder: 2 },
        { branch: "Guliston", category: "Bo'sh", consignment: false, soldQty: 0, returnedQty: 0, sortOrder: 9 }
      ]
    });
    expect(sheet.moneyRows).toEqual([
      { branch: "Andijon", savdo: 1_000_000, kirim: 1_559_800 },
      { branch: "Guliston", savdo: 150_000, kirim: null }
    ]);
    expect(sheet.categories).toEqual(["SOF"]);
    expect(sheet.pieceRows[0]?.cells.SOF).toEqual({ naqt: 12, konsignatsiya: 13 });
    expect(sheet.pieceTotals.SOF).toEqual({ naqt: 12, konsignatsiya: 13 });
    expect(sheet.pieceRows.map((r) => r.branch)).toEqual(["Andijon", "Guliston"]);
    expect(sheet.pieceRows[1]?.cells.SOF).toBeUndefined();
  });

  it("qaytarilgan dona sotuvdan oshsa kategoriya tushib qoladi", () => {
    const sheet = buildSalesSheet({
      branchOrder: ["Andijon"],
      sales: [],
      refunds: [],
      kirim: [],
      pieces: [
        { branch: "Andijon", category: "SOF", consignment: true, soldQty: 4, returnedQty: 9, sortOrder: 1 }
      ]
    });
    expect(sheet.categories).toEqual([]);
    expect(sheet.pieceRows).toEqual([]);
  });
});

describe("to'lov turi va sozlama", () => {
  it("naqd usullarni taniydi", () => {
    expect(isCashPaymentType("Naqd")).toBe(true);
    expect(isCashPaymentType("pm-cash")).toBe(true);
    expect(isCashPaymentType("Наличные")).toBe(true);
    expect(isCashPaymentType("Перечисление")).toBe(false);
  });

  it("tokenni saqlaydi va bo'sh yozuvni tashlaydi", () => {
    const current = parseDailyReportSettings({
      enabled: false,
      botToken: "123:ABC",
      chatIds: ["-1001"],
      kassaTime: "09:00",
      salesTime: "09:05"
    });
    const next = applyDailyReportPatch(current, {
      enabled: true,
      botToken: "",
      chatIds: ["-1001", "", "-1002"],
      kassaTime: "08:30",
      salesTime: "09:05"
    });
    expect(next.botToken).toBe("123:ABC");
    expect(next.chatIds).toEqual(["-1001", "-1002"]);
    expect(next.kassaTime).toBe("08:30");
    expect(next.enabled).toBe(true);
  });

  it("tokenni javobda ochmaydi va o'chirish belgisini tinglaydi", () => {
    const current = parseDailyReportSettings({ botToken: "123456:TOKEN", chatIds: "-1001, -1001" });
    const masked = maskDailyReportSettings(current);
    expect(masked.hasBotToken).toBe(true);
    expect(masked.tokenTail).toBe("OKEN");
    expect(JSON.stringify(masked)).not.toContain("123456:TOKEN");
    expect(current.chatIds).toEqual(["-1001"]);
    expect(applyDailyReportPatch(current, { clearBotToken: true }).botToken).toBe("");
    expect(applyDailyReportPatch(current, { kassaTime: "25:99" }).kassaTime).toBe("09:00");
  });
});
