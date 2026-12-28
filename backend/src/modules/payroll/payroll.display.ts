import { prisma } from "../../config/database";
import { tradeDirectionDisplayFromRef } from "../sales-directions/trade-direction-display.pure";
import { branchLabelLookup, branchVisibleName } from "../tenant-settings/branch-display.pure";
import { loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";

/** Filial va yo‘nalish yorlig‘i: katalog nomi, saqlangan kalit o‘zgarmaydi. */
export async function loadPayrollPersonLabels(tenantId: number) {
  const [branches, directions] = await Promise.all([
    loadBranchLabelSources(tenantId),
    prisma.tradeDirection.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, code: true }
    })
  ]);
  const branchLookup = branchLabelLookup(branches);
  const dirById = new Map(directions.map((d) => [d.id, d]));
  return {
    branch: (raw: string | null | undefined) => branchVisibleName(raw, branchLookup),
    direction: (id: number | null | undefined, legacy: string | null | undefined) =>
      tradeDirectionDisplayFromRef(id != null ? (dirById.get(id) ?? null) : null, legacy ?? null)
  };
}
