/**
 * Andijon / Namangan / Qoqon (/ Fargona) — roster agent mijozlarini
 * uy ombor + viloyatga qaytarish; noto‘g‘ri vakant agentni almashtirish.
 */

export type BranchHome = {
  warehouseId: number;
  region: string;
  agentPrefixes: string[];
};

export type ClientHomeRow = {
  id: number;
  warehouseId: number | null;
  region: string | null;
  agentCode: string | null;
};

function normRegion(region: string | null | undefined): string {
  return (region ?? "").trim().toUpperCase().replace(/[''`ʻʼ‘’]/g, "");
}

export function regionMatchesHome(region: string | null | undefined, homeRegion: string): boolean {
  const r = normRegion(region);
  const h = normRegion(homeRegion);
  if (!r || !h) return false;
  // QOQON SHAXAR ↔ QOQON…
  const head = h.split(/\s+/)[0] ?? h;
  return r === h || r.startsWith(head);
}

export function homeForAgentCode(
  agentCode: string | null | undefined,
  homes: BranchHome[]
): BranchHome | null {
  const code = (agentCode ?? "").trim().toUpperCase();
  if (!code) return null;
  for (const h of homes) {
    if (h.agentPrefixes.some((p) => code.startsWith(p.toUpperCase()))) return h;
  }
  return null;
}

/** Roster agent + noto‘g‘ri ombor/viloyat → uyga. */
export function planMarkedClientHomeRepairs(
  rows: ClientHomeRow[],
  homes: BranchHome[]
): Array<{ id: number; warehouseId: number; region: string }> {
  const out: Array<{ id: number; warehouseId: number; region: string }> = [];
  for (const r of rows) {
    const home = homeForAgentCode(r.agentCode, homes);
    if (!home) continue;
    const whOk = r.warehouseId === home.warehouseId;
    const regionOk = regionMatchesHome(r.region, home.region);
    if (whOk && regionOk) continue;
    out.push({ id: r.id, warehouseId: home.warehouseId, region: home.region });
  }
  return out;
}

/**
 * Qoqon mijozlari Namangan vakantiga (PMNAM007) yopishgan:
 * region/warehouse Qoqon bo‘lsa → PMQQ005.
 */
export function planVacantAgentRemaps(
  rows: Array<{
    id: number;
    warehouseId: number | null;
    region: string | null;
    agentCode: string | null;
  }>,
  opts: {
    fromAgentCode: string;
    toAgentId: number;
    homeWarehouseId: number;
    homeRegion: string;
  }
): Array<{ id: number; toAgentId: number }> {
  const from = opts.fromAgentCode.trim().toUpperCase();
  const out: Array<{ id: number; toAgentId: number }> = [];
  for (const r of rows) {
    if ((r.agentCode ?? "").trim().toUpperCase() !== from) continue;
    if (r.warehouseId !== opts.homeWarehouseId) continue;
    if (!regionMatchesHome(r.region, opts.homeRegion)) continue;
    out.push({ id: r.id, toAgentId: opts.toAgentId });
  }
  return out;
}

/** Filial omborlaridagi zakaz: order.wh ≠ client.wh → client.wh. */
export function planOrdersAlignToClientWarehouse(
  rows: Array<{ orderId: number; orderWh: number | null; clientWh: number | null }>,
  branchWarehouseIds: number[]
): Array<{ orderId: number; toWarehouseId: number }> {
  const set = new Set(branchWarehouseIds);
  const out: Array<{ orderId: number; toWarehouseId: number }> = [];
  for (const r of rows) {
    if (r.orderWh == null || r.clientWh == null) continue;
    if (r.orderWh === r.clientWh) continue;
    // Faqat filial omborlari orasidagi chalkashlik (22-kabi return omboriga tegilmaydi)
    if (!set.has(r.orderWh) || !set.has(r.clientWh)) continue;
    out.push({ orderId: r.orderId, toWarehouseId: r.clientWh });
  }
  return out;
}

/** Home rejasini client→warehouse xaritasiga qo‘llash (order rejasidan oldin). */
export function applyPlannedHomesToClientWh(
  clientWh: Map<number, number | null>,
  homesFix: Array<{ id: number; warehouseId: number }>
): Map<number, number | null> {
  const out = new Map(clientWh);
  for (const h of homesFix) out.set(h.id, h.warehouseId);
  return out;
}
