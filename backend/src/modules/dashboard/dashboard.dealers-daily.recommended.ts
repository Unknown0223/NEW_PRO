/** SalesDoc `/dashboard/daily` — рекомендуемый план / индекс (summa turi). */

export type RecommendedPlanInput = {
  monthlyPlan: number;
  soldMtd: number;
  totalWorkingDays: number;
  workedDays: number;
  dayFact: number;
};

export type RecommendedPlanResult = {
  recommended: number;
  fact: number;
  index: number;
};

/**
 * CS3: moPlan = oy / ish_kunlari; acPlan = (oy − MTD) / qolgan.
 * tplan = acPlan < 0 ? moPlan : acPlan; index faqat oy rejasi > 0 bo‘lsa.
 */
export function computeRecommendedPlan(input: RecommendedPlanInput): RecommendedPlanResult {
  const monthly = Number.isFinite(input.monthlyPlan) ? input.monthlyPlan : 0;
  const sold = Number.isFinite(input.soldMtd) ? input.soldMtd : 0;
  const totalDays = Math.max(0, Math.floor(input.totalWorkingDays));
  const worked = Math.max(0, Math.floor(input.workedDays));
  const fact = Number.isFinite(input.dayFact) ? input.dayFact : 0;

  const moPlan = totalDays > 0 ? monthly / totalDays : 0;
  const remain = Math.max(totalDays - worked, 0);
  const acPlan = remain > 0 ? (monthly - sold) / remain : moPlan;
  const tplan = acPlan < 0 ? moPlan : acPlan;

  const recommended = Number.isFinite(tplan) ? Math.round(tplan) : 0;
  const index =
    monthly > 0 && tplan > 0 && Number.isFinite(fact / tplan)
      ? Math.round((fact * 100) / tplan)
      : 0;

  return { recommended, fact, index };
}

export function successVisitPct(akb: number, planned: number): number {
  if (!(planned > 0)) return 0;
  return Math.round((akb / planned) * 10000) / 100;
}
