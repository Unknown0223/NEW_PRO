/** Oplata KPI: reja va fakt (agentga yig'ilgan to'lovlar). */

export const paymentPct = (fact: number, plan: number) =>
  plan > 0 ? Math.round((fact / plan) * 10000) / 100 : 0;

/** To'lov yozuvi so'rovidan to'lov id'lari: yo'ldagi `/payments/:id` yoki tanadagi `ids`. */
export function paymentIdsFromRequest(path: string, body: unknown): number[] {
  const one = path.match(/^\/api\/[^/]+\/payments\/(\d+)(?:\/|$)/);
  if (one) return [Number(one[1])];
  if (!/^\/api\/[^/]+\/payments\/batch-[a-z-]+$/.test(path)) return [];
  const raw = (body as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((x): x is number => Number.isInteger(x) && (x as number) > 0))];
}
