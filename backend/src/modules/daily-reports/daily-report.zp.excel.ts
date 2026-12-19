import ExcelJS from "exceljs";
import type { ZpOccupancyRow } from "./daily-report.zp.pure";

export type ZpKpiFact = {
  slotId: number;
  userId: number | null;
  /** Link boshlanishi — qator bilan moslash (vacant: null) */
  startedAt: string | null;
  kpiGroupId: number;
  plan: number;
  orderAmount: number;
  returnAmount: number;
  consignmentFact: number;
};

export type ZpPayrollAmount = {
  userId: number;
  oylik: number;
  /** Ishlangan kunlarga prorata oklad (base_salary) */
  fixsa: number;
  dorojniy: number;
  nollash?: number;
  kpi1?: number;
  kpi2?: number;
  kpi3?: number;
  kpi4?: number;
};

export type ZpFillInput = {
  templatePath: string;
  sheetName: string;
  kpiGroupNames: string[];
  rows?: ZpOccupancyRow[];
  kpiFacts?: ZpKpiFact[];
  payroll?: ZpPayrollAmount[];
  /** KPI group ids parallel to kpiGroupNames */
  kpiGroupIds?: number[];
};

const KPI_NAME_CELLS = ["BA2", "BG2", "BM2", "BS2"] as const;
const KPI_PLAN_COLS = [53, 59, 65, 71] as const; // BA, BG, BM, BS
const KPI_ORDER_COLS = [54, 60, 66, 72] as const;
const KPI_RETURN_COLS = [55, 61, 67, 73] as const;
const KPI_FACT_COLS = [56, 62, 68, 74] as const;

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v == null) return "";
  if (typeof v === "object" && v !== null && "richText" in v) {
    return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
  }
  if (typeof v === "object" && v !== null && "formula" in v) return "";
  return String(v);
}

function clearColumn(ws: ExcelJS.Worksheet, col: number) {
  const max = Math.max(ws.rowCount, 80);
  for (let r = 1; r <= max; r++) {
    ws.getCell(r, col).value = null;
  }
}

function findHeaderCol(ws: ExcelJS.Worksheet, row: number, label: string): number | null {
  const want = label.trim().toUpperCase();
  let found: number | null = null;
  ws.getRow(row).eachCell({ includeEmpty: false }, (cell, col) => {
    if (cellText(cell).trim().toUpperCase() === want) found = col;
  });
  return found;
}

function factForRow(
  facts: ZpKpiFact[],
  row: ZpOccupancyRow,
  kpiGroupId: number
): ZpKpiFact | undefined {
  return facts.find(
    (x) =>
      x.slotId === row.slotId &&
      x.kpiGroupId === kpiGroupId &&
      x.userId === row.userId &&
      x.startedAt === row.startedAt
  );
}

function planForSlot(facts: ZpKpiFact[], slotId: number, kpiGroupId: number): number {
  const hit = facts.find((x) => x.slotId === slotId && x.kpiGroupId === kpiGroupId && x.plan > 0);
  return hit?.plan ?? 0;
}

/** Shablonni ochib: bitta list, oy nomi, FARQ/kons PLAN/% tozalash, KPI nomlari. */
export async function prepareZpWorkbook(input: ZpFillInput): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(input.templatePath);
  const keep =
    wb.worksheets.find((w) => /OKTYABR|DEKABR|NOYABR|SENTABR|AVGUST/i.test(w.name)) ?? wb.worksheets[0];
  if (!keep) throw new Error("ZP_TEMPLATE_EMPTY");
  for (const ws of [...wb.worksheets]) {
    if (ws !== keep) wb.removeWorksheet(ws.id);
  }
  keep.name = input.sheetName.slice(0, 31);

  const farqCol = findHeaderCol(keep, 3, "FARQ");
  if (farqCol) clearColumn(keep, farqCol);

  clearColumn(keep, 49); // AW PLAN kons
  clearColumn(keep, 51); // AY FACT%
  keep.getCell("AW2").value = null;
  keep.getCell("AW3").value = null;
  keep.getCell("AY2").value = null;
  keep.getCell("AY3").value = null;

  input.kpiGroupNames.slice(0, 4).forEach((name, i) => {
    const addr = KPI_NAME_CELLS[i];
    if (addr) keep.getCell(addr).value = name;
  });

  if (input.rows?.length) {
    fillOccupancyRows(keep, input);
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

function fillOccupancyRows(ws: ExcelJS.Worksheet, input: ZpFillInput) {
  const rows = input.rows ?? [];
  const facts = input.kpiFacts ?? [];
  const pay = input.payroll ?? [];
  const groupIds = input.kpiGroupIds ?? [];
  const startRow = 5;
  // Shablon formulalarini ham tozalash — qiymatlar tizimdan
  for (let r = startRow; r <= Math.max(ws.rowCount, startRow + rows.length + 5); r++) {
    for (let c = 1; c <= 110; c++) {
      ws.getCell(r, c).value = null;
    }
  }

  rows.forEach((row, i) => {
    const r = startRow + i;
    if (row.showSlotCode) ws.getCell(r, 1).value = row.slotCode;
    ws.getCell(r, 2).value = row.userName || null;
    ws.getCell(r, 3).value = row.branch;
    ws.getCell(r, 36).value = { formula: `SUM(E${r}:AI${r})` };
    const isSvr = row.slotType === "svr" || /svr|supervisor/i.test(row.slotType);
    ws.getCell(r, 38).value = isSvr ? "СВР" : "ТП";

    if (row.userId != null) {
      const p = pay.find((x) => x.userId === row.userId);
      if (p) {
        ws.getCell(r, 39).value = p.fixsa || null; // AM FIXSA (worked)
        ws.getCell(r, 40).value = p.dorojniy || null; // AN
        ws.getCell(r, 41).value = p.nollash || null; // AO
        ws.getCell(r, 42).value = p.kpi1 || null;
        ws.getCell(r, 43).value = p.kpi2 || null;
        ws.getCell(r, 44).value = p.kpi3 || null;
        ws.getCell(r, 45).value = p.kpi4 || null;
        ws.getCell(r, 97).value = p.oylik || null; // CS OYLIK
      }
    }

    groupIds.forEach((gid, gi) => {
      const f = factForRow(facts, row, gid);
      const planCol = KPI_PLAN_COLS[gi];
      const orderCol = KPI_ORDER_COLS[gi];
      const retCol = KPI_RETURN_COLS[gi];
      const factCol = KPI_FACT_COLS[gi];
      if (!planCol || !orderCol || !retCol || !factCol) return;
      // PLAN — slot to‘liq; faqat asosiy (qizil emas) qatorda, double-count yo‘q
      if (!row.red) {
        const plan = f?.plan || planForSlot(facts, row.slotId, gid);
        ws.getCell(r, planCol).value = plan || null;
      }
      ws.getCell(r, orderCol).value = f?.orderAmount || null;
      ws.getCell(r, retCol).value = f?.returnAmount || null;
      const fact = (f?.orderAmount ?? 0) - Math.abs(f?.returnAmount ?? 0);
      ws.getCell(r, factCol).value = fact || null;
      if (gi === 0 && f?.consignmentFact) {
        ws.getCell(r, 50).value = f.consignmentFact;
      }
    });

    if (row.red) {
      for (let c = 1; c <= 110; c++) {
        const cell = ws.getCell(r, c);
        const prev = cell.font ?? {};
        cell.font = { ...prev, color: { argb: "FFFF0000" }, bold: prev.bold };
      }
    }
  });
}

export async function buildZpDashboardBuffer(input: ZpFillInput): Promise<Buffer> {
  return prepareZpWorkbook(input);
}
