import type ExcelJS from "exceljs";
import { colLetter, quoteSheet } from "./res-report.styles";

export type MainBlockId =
  | "identity"
  | "attendance"
  | "role"
  | "salary_grid"
  | "kpi"
  | "kpi_item"
  | "kpi_total"
  | "clients"
  | "payroll"
  | "kirim"
  | "delivery";

export type MainBlockSpec = {
  id: MainBlockId;
  /** Excel Name Manager (Диспетчер имён) nomi — avtomatik yangilanadigan blok belgisi. */
  definedName: string;
  label: string;
  fromCol: string;
  toCol: string;
};

export type KpiBlockCols = {
  idx: number;
  lbl: string;
  plan: string;
  ord: string;
  ret: string;
  fact: string;
  pct: string;
  /** `PLAN` varag'idagi mos ustun harfi (`D`, `E`, `F`, ...). */
  planCol: string;
  /** Oylik (earned payroll) blokidagi mos KPI bonus ustuni. */
  bonusCol: string;
  /** Oklad setkasi (salary grid) blokidagi mos KPI baza ustuni. */
  gridCol: string;
};

export type MainColSpec = {
  col: number;
  letter: string;
  width: number;
  hidden?: boolean;
  outline?: number;
  spacer?: boolean;
};

export type MainSheetLayout = {
  kpiCount: number;
  lastCol: number;
  trailingCol: number;
  cols: MainColSpec[];
  spacerCols: Set<string>;
  kpiLabelCols: Set<string>;
  boldCols: Set<string>;
  kpiBlocks: KpiBlockCols[];
  grid: { fix: string; road: string; nollash: string; kpi: string[]; total: string; itog: string };
  total: { plan: string; ord: string; ret: string; fact: string; pct: string };
  clients: { okb: string; akb: string };
  payroll: {
    fix: string;
    road: string;
    nollash: string;
    kpi: string[];
    obshiy: string;
    dop: string;
    uchr: string;
    oylik: string;
    fromIdx: number;
    toIdx: number;
  };
  cash: { kirim: string; rasxod: string };
  delivery: { total: string; days: string; name: string; fix: string; road: string; plan: string };
  blocks: MainBlockSpec[];
};

/**
 * `kpiCount` (aktiv KPI guruhlari soni) asosida asosiy varaqning barcha bloklari va
 * ustun koordinatalarini dinamik hisoblaydi. `kpiCount === 4` bo'lganda asl `NOYABR_2026`
 * (`A:CX`, 102 ustun) bilan 100% ustma-ust tushadi; KPI ko'paysa kengayadi, kamaysa qisqaradi.
 */
export function buildMainLayout(rawKpiCount: number): MainSheetLayout {
  const kpiCount = Math.max(1, Math.trunc(rawKpiCount || 1));
  const cols: MainColSpec[] = [];
  const spacerCols = new Set<string>();
  const kpiLabelCols = new Set<string>();
  let cursor = 1;

  const push = (width: number, opts: { hidden?: boolean; outline?: number; spacer?: boolean; kpiLbl?: boolean } = {}): string => {
    const col = cursor++;
    const letter = colLetter(col);
    cols.push({ col, letter, width, hidden: opts.hidden, outline: opts.outline, spacer: opts.spacer });
    if (opts.spacer) spacerCols.add(letter);
    if (opts.kpiLbl) kpiLabelCols.add(letter);
    return letter;
  };
  const h = (w: number) => push(w, { hidden: true, outline: 1 });
  const sp = (w = 2.5, kpiLbl = false) => push(w, { spacer: true, kpiLbl });

  // 1. Identity (`A:C`)
  const idFrom = push(12.5);
  push(26);
  const idTo = push(13);
  sp(2.5);

  // 2. Attendance (`E:AI` hidden + `AJ`)
  const attFrom = h(4);
  for (let d = 2; d <= 31; d++) h(3.1);
  const attTo = push(6);
  sp(2.5);

  // 3. Role (`AL`)
  const roleCol = push(4.5);

  // 4. Salary grid (`AM:AU` when kpiCount=4)
  const gFix = h(10.5);
  const gRoad = h(10.5);
  const gNollash = h(10.5);
  const gKpi: string[] = [];
  for (let i = 0; i < kpiCount; i++) gKpi.push(h(15));
  const gTotal = h(10.5);
  const gItog = push(12);

  // 5. KPI blocks (each: hidden label spacer + PLAN + Заказ + Возврат + FACT + FACT %)
  const rawKpis: Array<Omit<KpiBlockCols, "bonusCol">> = [];
  for (let i = 0; i < kpiCount; i++) {
    const lbl = sp(2.2, true);
    const plan = push(i === 1 || i === 2 ? 18 : 16);
    const ord = h(12);
    const ret = h(12);
    const fact = h(12);
    const pct = h(7.5);
    rawKpis.push({ idx: i, lbl, plan, ord, ret, fact, pct, planCol: colLetter(4 + i), gridCol: gKpi[i]! });
  }
  sp(2.2);
  const tPlan = push(14);
  const tOrd = h(12.5);
  const tRet = h(12.5);
  const tFact = h(12.5);
  const tPct = h(7.5);
  sp(2.5);

  // 6. Clients (OKB / AKB)
  const okb = push(7.5);
  const akb = h(6);
  sp(2.5);

  // 7. Earned payroll
  const payFromIdx = cursor;
  const pFix = h(11);
  const pRoad = h(11);
  const pNollash = h(11);
  const pKpi: string[] = [];
  for (let i = 0; i < kpiCount; i++) pKpi.push(h(11));
  const pObshiy = h(11);
  const pDop = h(11);
  const pUchr = push(11);
  const pOylik = push(13);
  const payToIdx = cursor - 1;
  sp(2);

  // 8. Cash & Expense (KIRIM / RASXOD)
  const kirim = push(14);
  const rasxod = push(13);
  sp(2.5);

  // 9. Delivery (DOSTAVKA)
  const dTotal = push(13);
  const dDays = h(8);
  const dName = h(26);
  const dFix = h(11.5);
  const dRoad = h(11.5);
  const dPlan = h(11.5);

  const lastCol = cursor - 1;
  const trailingCol = cursor;

  const kpiBlocks: KpiBlockCols[] = rawKpis.map((k, i) => ({ ...k, bonusCol: pKpi[i]! }));
  const boldCols = new Set<string>([pOylik, gItog, tPct, ...kpiBlocks.map((k) => k.pct)]);

  const blocks: MainBlockSpec[] = [
    { id: "identity", definedName: "RES_BLK_IDENTITY", label: "Xodim / F.I.Sh", fromCol: idFrom, toCol: idTo },
    { id: "attendance", definedName: "RES_BLK_ATTENDANCE", label: "Tabel (1-31)", fromCol: attFrom, toCol: attTo },
    { id: "role", definedName: "RES_BLK_ROLE", label: "Rol", fromCol: roleCol, toCol: roleCol },
    { id: "salary_grid", definedName: "RES_BLK_GRID", label: "Oklad setkasi", fromCol: gFix, toCol: gItog },
    { id: "kpi", definedName: "RES_BLK_KPI", label: "KPI bloki", fromCol: kpiBlocks[0]!.plan, toCol: kpiBlocks[kpiCount - 1]!.pct },
    ...kpiBlocks.map((k): MainBlockSpec => ({
      id: "kpi_item",
      definedName: `RES_BLK_KPI_${k.idx + 1}`,
      label: `KPI_${k.idx + 1}`,
      fromCol: k.plan,
      toCol: k.pct
    })),
    { id: "kpi_total", definedName: "RES_BLK_KPI_TOTAL", label: "Jami KPI", fromCol: tPlan, toCol: tPct },
    { id: "clients", definedName: "RES_BLK_CLIENTS", label: "OKB / AKB", fromCol: okb, toCol: akb },
    { id: "payroll", definedName: "RES_BLK_PAYROLL", label: "Jami oylik", fromCol: pFix, toCol: pOylik },
    { id: "kirim", definedName: "RES_BLK_KIRIM", label: "Kirim va Rasxod", fromCol: kirim, toCol: rasxod },
    { id: "delivery", definedName: "RES_BLK_DELIVERY", label: "Dostavka", fromCol: dTotal, toCol: dPlan }
  ];

  return {
    kpiCount,
    lastCol,
    trailingCol,
    cols,
    spacerCols,
    kpiLabelCols,
    boldCols,
    kpiBlocks,
    grid: { fix: gFix, road: gRoad, nollash: gNollash, kpi: gKpi, total: gTotal, itog: gItog },
    total: { plan: tPlan, ord: tOrd, ret: tRet, fact: tFact, pct: tPct },
    clients: { okb, akb },
    payroll: { fix: pFix, road: pRoad, nollash: pNollash, kpi: pKpi, obshiy: pObshiy, dop: pDop, uchr: pUchr, oylik: pOylik, fromIdx: payFromIdx, toIdx: payToIdx },
    cash: { kirim, rasxod },
    delivery: { total: dTotal, days: dDays, name: dName, fix: dFix, road: dRoad, plan: dPlan },
    blocks
  };
}

/** Excel `definedNames` (Диспетчер имён) orqali har bir blok chegarasini belgilash. */
export function registerMainBlockNames(
  wb: ExcelJS.Workbook,
  sheetName: string,
  layout: MainSheetLayout,
  lastDataRow: number
): void {
  const endRow = Math.max(3, lastDataRow);
  const sq = quoteSheet(sheetName);
  for (const blk of layout.blocks) {
    wb.definedNames.add(`${sq}!$${blk.fromCol}$1:$${blk.toCol}$${endRow}`, blk.definedName);
  }
}
