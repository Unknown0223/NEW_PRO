/**
 * Fargona bazasiga yopishib qolgan / Fargona agentining
 * boshqa ombor-viloyatga «ketgan» mijozlari.
 */

export type FargonaClientRow = {
  id: number;
  warehouseId: number | null;
  region: string | null;
  agentCode: string | null;
};

export function isFargonaRegion(region: string | null | undefined): boolean {
  const r = (region ?? "").trim().toUpperCase().replace(/[''`ʻʼ‘’]/g, "");
  return r.startsWith("FARGONA") || r.startsWith("FERGANA");
}

export function planFargonaClientHomeRepairs(
  rows: FargonaClientRow[],
  opts: { fargonaWarehouseId: number; fargonaRegion: string }
): Array<{ id: number; warehouseId: number; region: string }> {
  const out: Array<{ id: number; warehouseId: number; region: string }> = [];
  for (const r of rows) {
    const code = (r.agentCode ?? "").trim().toUpperCase();
    if (!code.startsWith("PMFAR") && !code.startsWith("FEREX")) continue;
    const whOk = r.warehouseId === opts.fargonaWarehouseId;
    const regionOk = isFargonaRegion(r.region);
    if (whOk && regionOk) continue;
    out.push({
      id: r.id,
      warehouseId: opts.fargonaWarehouseId,
      region: opts.fargonaRegion
    });
  }
  return out;
}

export function planOrdersMisfiledOnFargonaWarehouse(
  rows: Array<{ orderId: number; orderWh: number | null; clientWh: number | null }>,
  fargonaWarehouseId: number
): Array<{ orderId: number; toWarehouseId: number }> {
  const out: Array<{ orderId: number; toWarehouseId: number }> = [];
  for (const r of rows) {
    if (r.orderWh !== fargonaWarehouseId) continue;
    if (r.clientWh == null || r.clientWh === fargonaWarehouseId) continue;
    out.push({ orderId: r.orderId, toWarehouseId: r.clientWh });
  }
  return out;
}
