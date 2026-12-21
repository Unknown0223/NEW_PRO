import ExcelJS from "exceljs";
import { repairResWorkbookBuffer } from "./res-report.xlsx-repair.pure";
import { computeResSummary, resolveKpiCount } from "./res-report.data.helpers";
import { resolveResReportFilename } from "./res-report.settings.pure";
import { buildKirimSheet, buildPlanSheet, buildSavdoPlanSheet } from "./res-report.sheet-data";
import { buildKassaSheet, buildSavdoSheet } from "./res-report.sheet-helpers";
import { buildMainSheet } from "./res-report.sheet-main";
import { buildMainLayout } from "./res-report.sheet-main.blocks";
import type { ResGenerateOptions, ResReportData, ResSummaryMetrics } from "./res-report.types";

/**
 * `ResReportData` dan «РЕС» Excel kitobini (`.xlsx`) Buffer ko'rinishida quradi.
 * Standart (`includeHelperSheets = false`): faqat **1 ta asosiy varaq** (`<OY_YIL>` / `NOYABR_2026`);
 * barcha tashqi ko'rsatkichlar (Plan, Zakaz, Vazvrat, AKB, Kirim) tizimda hisoblanib to'g'ridan-to'g'ri
 * yoziladi, varaq ichidagi barcha formulalar (FACT, %, KPI bonus, OYLIK, RASXOD, СВР, RESPUBLIKA) jonli qoladi.
 * `includeHelperSheets = true` bo'lsa 6 varaq (`<OY_YIL>`, `SAVDO`, `KASSA`, `SAVDO_PLAN`, `KIRIM SUMMALARI `, `PLAN`) qo'shiladi.
 */
export async function buildResWorkbookBuffer(
  data: ResReportData,
  opts: { includeHelperSheets?: boolean } = {}
): Promise<Buffer> {
  const includeHelpers = opts.includeHelperSheets === true;
  const kpiCount = resolveKpiCount(data.teams);
  const layout = buildMainLayout(kpiCount);
  const wb = new ExcelJS.Workbook();
  wb.creator = "SALEC";
  wb.created = new Date(data.generatedAtIso);
  wb.modified = wb.created;
  wb.calcProperties.fullCalcOnLoad = true;

  if (!includeHelpers) {
    buildMainSheet(wb, data, layout, {
      linkHelpers: false,
      salesLastRow: 2,
      hasSales: false,
      planLastRow: 2,
      hasPlan: false,
      payLastRow: 2,
      hasPay: false
    });
    const raw = await wb.xlsx.writeBuffer();
    return repairResWorkbookBuffer(Buffer.isBuffer(raw) ? raw : Buffer.from(raw));
  }

  const salesMeta = {
    salesLastRow: Math.max(2, data.salesRows.length + 1),
    hasSales: data.salesRows.length > 0,
    debtLastRow: Math.max(3, data.debtRows.length + 2),
    hasDebt: data.debtRows.length > 0
  };
  const payMeta = {
    payLastRow: Math.max(2, data.programPayments.length + 1),
    hasPay: data.programPayments.length > 0,
    cashLastRow: Math.max(2, data.cashDeskPayments.length + 1),
    hasCash: data.cashDeskPayments.length > 0
  };

  // `PLAN` oxirgi qatorini oldindan aniq hisoblash (asosiy varaq 1-bo'lishi uchun)
  let planRows = 1;
  for (const b of data.planBlocks) {
    planRows += 2; // header + region subtotal
    for (const t of b.teams) planRows += t.agents.length + 1; // agents + svr
    planRows += 1; // bo'sh ajratuvchi qator
  }
  const hasPlan = data.planBlocks.some((b) => b.teams.length > 0);
  const planLastRow = Math.max(2, planRows);

  buildMainSheet(wb, data, layout, {
    linkHelpers: true,
    salesLastRow: salesMeta.salesLastRow,
    hasSales: salesMeta.hasSales,
    planLastRow,
    hasPlan,
    payLastRow: payMeta.payLastRow,
    hasPay: payMeta.hasPay
  });
  buildSavdoSheet(wb, data, { ...salesMeta, ...payMeta });
  buildKassaSheet(wb, data, { ...salesMeta, ...payMeta });
  buildSavdoPlanSheet(wb, data);
  buildKirimSheet(wb, data);
  buildPlanSheet(wb, data, kpiCount);

  const raw = await wb.xlsx.writeBuffer();
  return repairResWorkbookBuffer(Buffer.isBuffer(raw) ? raw : Buffer.from(raw));
}

export async function generateResReportForTenant(
  tenantId: number,
  opts: ResGenerateOptions = {}
): Promise<{ buffer: Buffer; filename: string; data: ResReportData; summary: ResSummaryMetrics }> {
  const { loadResReportData } = await import("./res-report.loader");
  const data = await loadResReportData(tenantId, opts);
  const buffer = await buildResWorkbookBuffer(data, { includeHelperSheets: opts.includeHelperSheets });
  const summary = computeResSummary(data);
  const filename = resolveResReportFilename(data.year, data.month, data.reportDateYmd);
  return { buffer, filename, data, summary };
}
