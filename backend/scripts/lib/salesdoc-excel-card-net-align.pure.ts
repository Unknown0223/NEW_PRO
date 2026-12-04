/** Excel Общий ↔ card_net farqini yopish uchun adjustment plan (pure). */

export type ExcelCardNetRow = {
  clientId: number;
  clientCode: string;
  excel: number;
  cardNet: number;
};

export type ExcelCardNetAlignPlan = {
  clientId: number;
  clientCode: string;
  number: string;
  entryKind: "payment" | "client_expense";
  amount: number;
};

export function excelAlignPaymentNumber(
  clientCode: string,
  prefix = "sd-excel-align"
): string {
  return `${prefix}-${clientCode.slice(0, 48)}`;
}

/**
 * card_net ni Excel/SD kartaga tenglashtirish:
 * excel > card_net → payment (kredit);
 * excel < card_net → client_expense (qarz).
 */
export function planExcelCardNetAlignments(
  rows: ExcelCardNetRow[],
  numberPrefix = "sd-excel-align"
): ExcelCardNetAlignPlan[] {
  const out: ExcelCardNetAlignPlan[] = [];
  for (const r of rows) {
    const delta = Math.round((r.excel - r.cardNet) * 100) / 100;
    if (Math.abs(delta) < 1) continue;
    if (delta > 0) {
      out.push({
        clientId: r.clientId,
        clientCode: r.clientCode,
        number: excelAlignPaymentNumber(r.clientCode, numberPrefix),
        entryKind: "payment",
        amount: delta
      });
    } else {
      out.push({
        clientId: r.clientId,
        clientCode: r.clientCode,
        number: excelAlignPaymentNumber(r.clientCode, numberPrefix),
        entryKind: "client_expense",
        amount: -delta
      });
    }
  }
  return out;
}

/** Excel vs card_net solishtirish xulosasi (faqat hisobot). */
export function summarizeExcelCardNetGaps(rows: ExcelCardNetRow[]): {
  matched: number;
  mismatched: number;
  excelSum: number;
  cardNetSum: number;
  absGapSum: number;
} {
  let matched = 0;
  let mismatched = 0;
  let excelSum = 0;
  let cardNetSum = 0;
  let absGapSum = 0;
  for (const r of rows) {
    excelSum += r.excel;
    cardNetSum += r.cardNet;
    const gap = Math.round((r.excel - r.cardNet) * 100) / 100;
    if (Math.abs(gap) < 1) matched += 1;
    else {
      mismatched += 1;
      absGapSum += Math.abs(gap);
    }
  }
  return {
    matched,
    mismatched,
    excelSum: Math.round(excelSum * 100) / 100,
    cardNetSum: Math.round(cardNetSum * 100) / 100,
    absGapSum: Math.round(absGapSum * 100) / 100
  };
}
