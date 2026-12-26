import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/config/database";
import { buildKassaWorkbook, buildSalesWorkbook } from "../src/modules/daily-reports/daily-report.excel";
import { loadDailyReportFacts } from "../src/modules/daily-reports/daily-report.query";
import { buildKassaSheet, buildSalesSheet } from "../src/modules/daily-reports/daily-report.pure";

async function databaseUp(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

describe("kunlik hisobot so'rovi", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("haqiqiy jadvallardan o'qiydi va excel yig'iladi", async () => {
    const up = await databaseUp();
    if (!up) {
      expect.fail("Baza ulanmadi, so'rov tekshirilmadi");
    }
    const tenants = await prisma.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM tenants WHERE is_active = true ORDER BY id LIMIT 1
    `;
    expect(tenants.length).toBeGreaterThan(0);
    const tenantId = tenants[0]!.id;
    const days = await prisma.$queryRaw<Array<{ day: Date | string }>>`
      SELECT (l.created_at AT TIME ZONE 'Asia/Tashkent')::date AS day
      FROM order_status_logs l
      JOIN orders o ON o.id = l.order_id
      WHERE o.tenant_id = ${tenantId}
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        AND l.to_status = 'delivered'
        AND l.superseded_at IS NULL
      ORDER BY day DESC
      LIMIT 1
    `;
    expect(days.length).toBeGreaterThan(0);
    const rawDay = days[0]!.day;
    const iso =
      rawDay instanceof Date
        ? `${rawDay.getUTCFullYear()}-${String(rawDay.getUTCMonth() + 1).padStart(2, "0")}-${String(rawDay.getUTCDate()).padStart(2, "0")}`
        : String(rawDay).slice(0, 10);
    const facts = await loadDailyReportFacts(tenantId, iso);
    expect(Array.isArray(facts.branchOrder)).toBe(true);
    expect(Array.isArray(facts.kirim)).toBe(true);
    expect(Array.isArray(facts.pieces)).toBe(true);
    for (const line of facts.pieces) {
      expect(line.category.length).toBeGreaterThan(0);
      expect(line.soldQty).toBeGreaterThanOrEqual(0);
      expect(line.returnedQty).toBeGreaterThanOrEqual(0);
    }
    const kassa = buildKassaSheet(facts);
    const sales = buildSalesSheet({
      branchOrder: facts.branchOrder,
      sales: facts.sales,
      refunds: facts.refunds,
      kirim: facts.kirim,
      pieces: facts.pieces
    });
    const kassaFile = await buildKassaWorkbook(iso, kassa);
    const salesFile = await buildSalesWorkbook(iso, sales);
    expect(sales.moneyRows.length + facts.pieces.length).toBeGreaterThan(0);
    expect(kassaFile.byteLength).toBeGreaterThan(1000);
    expect(salesFile.byteLength).toBeGreaterThan(1000);
    const kirim = kassa.rows.reduce((s, r) => s + (r.kirim ?? 0), 0);
    const naxt = kassa.rows.reduce((s, r) => s + (r.naxt ?? 0), 0);
    expect(kassa.totals.kirim).toBe(kirim);
    expect(kassa.totals.naxt).toBe(naxt);
    expect(naxt).toBeLessThanOrEqual(kirim);
  });
});
