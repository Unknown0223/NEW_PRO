export const DEBT_AGE_BUCKETS = ["d0_7", "d8_14", "d15_21", "d22_30", "d30_plus"] as const;
export type DebtAgeBucket = (typeof DEBT_AGE_BUCKETS)[number];

export type ClientCardDebtAging = {
  total: number;
  debtors: number;
  buckets: Record<DebtAgeBucket, number>;
};

function bucketForAge(ageDays: number): DebtAgeBucket {
  if (ageDays <= 7) return "d0_7";
  if (ageDays <= 14) return "d8_14";
  if (ageDays <= 21) return "d15_21";
  if (ageDays <= 30) return "d22_30";
  return "d30_plus";
}

/** Mijoz kartasidagi manfiy qoldiq. Zakaz yalpi summasi emas. */
export function debtAgingFromClientNets(
  rows: Array<{ net: number; ageDays: number }>
): ClientCardDebtAging {
  const buckets: Record<DebtAgeBucket, number> = {
    d0_7: 0,
    d8_14: 0,
    d15_21: 0,
    d22_30: 0,
    d30_plus: 0
  };
  let total = 0;
  let debtors = 0;
  for (const row of rows) {
    if (!(row.net < -0.009)) continue;
    const debt = -row.net;
    total += debt;
    debtors += 1;
    buckets[bucketForAge(row.ageDays)] += debt;
  }
  return { total, debtors, buckets };
}
