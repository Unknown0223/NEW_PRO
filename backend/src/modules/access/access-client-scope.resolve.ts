import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { loadClientTerritoryFilterBundle } from "../clients/clients.territory-filter";
import { expandBranchFilterKeys } from "../tenant-settings/branch-display.pure";
import {
  warehouseIdsForBranchFilterKeys,
  type BranchWarehouseSource,
  type WarehouseLabelSource
} from "../tenant-settings/branch-warehouse-filter.pure";
import { expandRegionFilterSynonyms } from "../tenant-settings/tenant-settings.territory";
import { loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";
import {
  buildClientAccessScopeWhere,
  type ClientAccessScopeInput
} from "./access-client-scope.pure";
import {
  scopedReportActorToClientAccessScope,
  type ScopedReportActor
} from "./access-staff-scope";

function uniquePositiveIds(ids: number[]): number[] {
  return [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
}

/** Filial kodlari → ombor id (katalog + `warehouseIdsForBranchFilterKeys`). */
export function branchWarehouseIdsFromBranchCodes(
  branchCodes: string[],
  branchSources: BranchWarehouseSource[],
  warehouses: WarehouseLabelSource[]
): number[] {
  const keys = expandBranchFilterKeys(branchCodes, branchSources);
  return uniquePositiveIds(warehouseIdsForBranchFilterKeys(keys, warehouses, branchSources));
}

/** Hudud terminlari → `clients.region` uchun sinonim kalitlari. */
export function territoryRegionKeysFromTerms(
  terms: string[],
  ref: Record<string, unknown> | undefined
): string[] {
  const out = new Set<string>();
  for (const raw of terms) {
    const term = raw.trim();
    if (!term) continue;
    out.add(term);
    for (const syn of expandRegionFilterSynonyms(ref, term)) {
      const s = syn.trim();
      if (s) out.add(s);
    }
  }
  return [...out];
}

async function territoryNamesFromIds(
  tenantId: number,
  territoryIds: number[]
): Promise<string[]> {
  const ids = uniquePositiveIds(territoryIds);
  if (ids.length === 0) return [];
  const rows = await prisma.territory.findMany({
    where: { tenant_id: tenantId, id: { in: ids }, deleted_at: null },
    select: { name: true, code: true }
  });
  return [
    ...new Set(
      rows.flatMap((t) => [t.name?.trim(), t.code?.trim()]).filter((s): s is string => Boolean(s))
    )
  ];
}

/**
 * Actor Dostup maydonlarini mijoz AND scope inputiga boyitadi:
 * filial → `branch_warehouse_ids`, hudud → `territory_region_keys`.
 */
export async function resolveClientAccessScopeInput(
  tenantId: number,
  actor: ScopedReportActor
): Promise<ClientAccessScopeInput> {
  const base = scopedReportActorToClientAccessScope(actor);
  const branchCodes = [...new Set((actor.branch_codes ?? []).map((c) => c.trim()).filter(Boolean))];
  const territoryTerms = [
    ...new Set((actor.territory_terms ?? []).map((t) => t.trim()).filter(Boolean))
  ];
  const territoryIds = uniquePositiveIds(actor.territory_ids ?? []);

  const needBranch = branchCodes.length > 0;
  const needTerritory = territoryTerms.length > 0 || territoryIds.length > 0;
  if (!needBranch && !needTerritory) {
    return base;
  }

  const [branchSources, warehouses, territoryBundle, linkedTerritoryNames] = await Promise.all([
    needBranch ? loadBranchLabelSources(tenantId) : Promise.resolve([] as BranchWarehouseSource[]),
    needBranch
      ? prisma.warehouse.findMany({
          where: { tenant_id: tenantId },
          select: { id: true, name: true, code: true }
        })
      : Promise.resolve([] as WarehouseLabelSource[]),
    needTerritory ? loadClientTerritoryFilterBundle(tenantId) : Promise.resolve(null),
    needTerritory && territoryIds.length > 0
      ? territoryNamesFromIds(tenantId, territoryIds)
      : Promise.resolve([] as string[])
  ]);

  const allTerritoryTerms = [...new Set([...territoryTerms, ...linkedTerritoryNames])];

  return {
    ...base,
    branch_warehouse_ids: needBranch
      ? branchWarehouseIdsFromBranchCodes(branchCodes, branchSources, warehouses)
      : (base.branch_warehouse_ids ?? []),
    branch_dimension_bound: needBranch || base.branch_dimension_bound,
    territory_region_keys: needTerritory
      ? territoryRegionKeysFromTerms(allTerritoryTerms, territoryBundle?.ref)
      : (base.territory_region_keys ?? [])
  };
}

export async function buildClientAccessScopeWhereForActor(
  tenantId: number,
  actor: ScopedReportActor
): Promise<Prisma.ClientWhereInput | null> {
  const input = await resolveClientAccessScopeInput(tenantId, actor);
  return buildClientAccessScopeWhere(input);
}