import { branchMatchKey, type BranchLabelSource } from "./branch-display.pure";

export type WarehouseLabelSource = {
  id: number;
  name?: string | null;
  code?: string | null;
};

export type BranchWarehouseSource = BranchLabelSource & {
  warehouse_ids?: number[] | null;
};

/**
 * Filial filtri kalitlari bo‘yicha ombor idlari:
 * ombor nomi/kodi yoki filial katalogidagi warehouse_ids.
 */
export function warehouseIdsForBranchFilterKeys(
  keys: string[],
  warehouses: WarehouseLabelSource[],
  branches: BranchWarehouseSource[] = []
): number[] {
  const want = new Set(
    keys
      .map((k) => branchMatchKey(k))
      .filter(Boolean)
  );
  if (want.size === 0) return [];

  const out = new Set<number>();
  for (const w of warehouses) {
    if (!Number.isFinite(w.id) || w.id <= 0) continue;
    for (const raw of [w.name, w.code]) {
      const t = (raw ?? "").trim();
      if (t && want.has(branchMatchKey(t))) {
        out.add(w.id);
        break;
      }
    }
  }

  for (const b of branches) {
    if (b.active === false) continue;
    const aliases = [(b.name ?? "").trim(), (b.code ?? "").trim(), (b.id ?? "").trim()].filter(
      Boolean
    );
    if (!aliases.some((a) => want.has(branchMatchKey(a)))) continue;
    for (const wid of b.warehouse_ids ?? []) {
      if (typeof wid === "number" && Number.isInteger(wid) && wid > 0) out.add(wid);
    }
  }

  return [...out];
}

/**
 * Client-balances filial filtri: ombor topilsa faqat warehouse_id;
 * aks holda agent.branch (legacy).
 */
export function clientBalancesBranchScope(
  warehouseIds: number[],
  branchKeys: string[]
):
  | { kind: "warehouse"; warehouseIds: number[] }
  | { kind: "agent_branch"; branchKeys: string[] } {
  if (warehouseIds.length > 0) {
    return { kind: "warehouse", warehouseIds: [...warehouseIds] };
  }
  return { kind: "agent_branch", branchKeys: [...branchKeys] };
}
