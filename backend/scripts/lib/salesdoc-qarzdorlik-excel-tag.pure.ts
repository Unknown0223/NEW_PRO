/** Excel «Qarzdorlik 2025» / «Консигнация» → SA tag plan (sof). */

export type QarzdorlikExcelRow = {
  code: string;
  name: string;
  obshiy: number;
  qarzdorlik2025: number;
  konsignatsiya: number;
};

export type QarzdorlikTagOrder = {
  id: number;
  totalSum: number;
  createdAtMs: number;
};

export type QarzdorlikTagPlan = {
  clientCode: string;
  clientId: number;
  targetAmount: number;
  orderIds: number[];
  taggedSum: number;
  remainder: number;
};

/** Qarzdorlik 2025 + Консигнация ustunlari (manfiy qarz) — bir xil SA teg. */
export function qarzdorlikTargetFromExcelRow(row: {
  qarzdorlik2025: number;
  konsignatsiya: number;
}): number {
  const q = row.qarzdorlik2025 < 0 ? -row.qarzdorlik2025 : 0;
  const k = row.konsignatsiya < 0 ? -row.konsignatsiya : 0;
  return Math.round((q + k) * 100) / 100;
}

/** SA card_net Excel Общий bilan mos (1 so‘m ichida). */
export function excelObshiyMatchesCardNet(obshiy: number, cardNet: number): boolean {
  return Math.abs(Math.round((obshiy - cardNet) * 100) / 100) < 1;
}

/**
 * FIFO (eski → yangi) zakazlarni target summaga yetguncha belgilash.
 * Remainder — keyin align client_expense.
 */
export function planQarzdorlikOrderTags(
  clientId: number,
  clientCode: string,
  targetAmount: number,
  orders: QarzdorlikTagOrder[]
): QarzdorlikTagPlan | null {
  const target = Math.round(targetAmount * 100) / 100;
  if (target < 1) return null;
  const sorted = [...orders].sort(
    (a, b) => a.createdAtMs - b.createdAtMs || a.id - b.id
  );
  const orderIds: number[] = [];
  let tagged = 0;
  for (const o of sorted) {
    if (tagged >= target - 0.005) break;
    const sum = Math.round(Math.abs(o.totalSum) * 100) / 100;
    if (sum < 0.01) continue;
    orderIds.push(o.id);
    tagged = Math.round((tagged + sum) * 100) / 100;
  }
  if (!orderIds.length && target < 1) return null;
  const remainder = Math.round((target - tagged) * 100) / 100;
  return {
    clientCode,
    clientId,
    targetAmount: target,
    orderIds,
    taggedSum: Math.min(tagged, target),
    remainder: remainder > 0.5 ? remainder : 0
  };
}

export function qarzdorlikAlignExpenseNumber(clientCode: string, prefix: string): string {
  return `${prefix}-qarz2025-${clientCode.slice(0, 40)}`;
}
