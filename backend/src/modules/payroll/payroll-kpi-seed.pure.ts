/** Seed stsenariysi: 70/80/90 KPI foizlari, tabel kunlari, savdo=plan×pct. */

export const KPI_PCTS = [0.7, 0.8, 0.9] as const;
export type KpiPct = (typeof KPI_PCTS)[number];

/** Deterministik shuffle: `seed` dan Fisher–Yates. Natija har doim {0.7,0.8,0.9} multiset. */
export function shufflePercents(seed: number): [KpiPct, KpiPct, KpiPct] {
  const arr: KpiPct[] = [...KPI_PCTS];
  let s = (seed >>> 0) || 1;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = t;
  }
  return [arr[0]!, arr[1]!, arr[2]!];
}

/** Ish kunidan 0..maxDeficit kam; min 1 (planDays≥1). */
export function workedDays(planDays: number, deficit: number, maxDeficit = 10): number {
  if (planDays <= 0) return 0;
  const d = Math.max(0, Math.min(maxDeficit, Math.floor(deficit)));
  return Math.max(1, planDays - d);
}

/** Yetkazilgan savdo = plan × pct (tiyinlarga yaxlitlash). */
export function factCost(planCost: number, pct: number): number {
  return Math.round(planCost * pct * 100) / 100;
}

export function deficitFromSeed(seed: number, maxDeficit = 10): number {
  const s = (seed >>> 0) || 1;
  return s % (maxDeficit + 1);
}
