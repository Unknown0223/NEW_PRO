/** Excel↔SD ledger reconcile: klassifikatsiya (pure). */

export type SdOrderAgg = {
  orderId: string;
  number: string;
  clientId: string;
  date: string;
  sum: number;
};

export type SaOrderRow = {
  id: number;
  number: string;
  clientId: number;
  clientCode: string;
  status: string;
  orderType: string;
  totalSum: number;
  /** ISO yoki YYYY-MM-DD */
  createdAt?: string;
};

export function classifySalesDocOrders(input: {
  sdOrders: SdOrderAgg[];
  saOrders: SaOrderRow[];
  excelCodes: Set<string>;
  /** Pull qamrovi oxiri (YYYY-MM-DD). Undan keyingi SA zakazlar phantom emas. */
  sdCoverageEnd?: string | null;
}): {
  missingSales: SdOrderAgg[];
  missingReturns: SdOrderAgg[];
  phantomDelivered: SaOrderRow[];
  beyondPull: SaOrderRow[];
  matchedNumbers: string[];
} {
  const sdByNum = new Map<string, SdOrderAgg>();
  for (const o of input.sdOrders) {
    if (!input.excelCodes.has(o.clientId)) continue;
    sdByNum.set(o.number, o);
  }
  const saByNum = new Map(input.saOrders.map((o) => [o.number, o]));
  const coverage = input.sdCoverageEnd?.slice(0, 10) || null;

  const missingSales: SdOrderAgg[] = [];
  const missingReturns: SdOrderAgg[] = [];
  for (const [num, o] of sdByNum) {
    if (saByNum.has(num)) continue;
    if (o.sum > 0) missingSales.push(o);
    else if (o.sum < 0) missingReturns.push(o);
  }

  const phantomDelivered: SaOrderRow[] = [];
  const beyondPull: SaOrderRow[] = [];
  for (const o of input.saOrders) {
    if (!input.excelCodes.has(o.clientCode)) continue;
    if (o.orderType !== "order" || o.status !== "delivered") continue;
    if (sdByNum.has(o.number)) continue;
    const day = o.createdAt?.slice(0, 10) ?? "";
    if (coverage && day && day > coverage) {
      beyondPull.push(o);
      continue;
    }
    phantomDelivered.push(o);
  }

  const matchedNumbers: string[] = [];
  for (const num of sdByNum.keys()) {
    if (saByNum.has(num)) matchedNumbers.push(num);
  }

  return {
    missingSales,
    missingReturns,
    phantomDelivered,
    beyondPull,
    matchedNumbers
  };
}

export function paymentTimeNeedsSync(
  sdDate: string,
  saPaidAt: Date | null,
  skewMs = 60_000
): boolean {
  if (!saPaidAt) return true;
  const m = sdDate.trim().match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?/);
  if (!m) return false;
  const iso = m[2]
    ? `${m[1]}T${m[2].length === 5 ? `${m[2]}:00` : m[2]}+05:00`
    : `${m[1]}T06:00:00+05:00`;
  const want = new Date(iso);
  if (Number.isNaN(want.getTime())) return false;
  return Math.abs(want.getTime() - saPaidAt.getTime()) > skewMs;
}
