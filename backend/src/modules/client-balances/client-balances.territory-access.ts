import type { Prisma } from "@prisma/client";
import {
  filterStringListByTerms,
  textMatchesTerritoryTerms
} from "../access/access-filter-options-scope";
import type { ClientBalanceTerritoryOptions } from "./client-balances.types";

/**
 * Territory-options natijasini Dostup terminlari + filial ruxsati bilan kesish.
 * `territoryTerms === null` / `allowedBranchNames === null` — cheklov yo‘q (admin).
 * Shahar/tuman/mahalla — agent-scoped DISTINCT querydan keladi; oblast termlari
 * shahar nomiga qo‘llanmaydi (Urganch ⊄ "Xorazm").
 */
export function applyAccessScopeToTerritoryOptions(
  opts: ClientBalanceTerritoryOptions,
  territoryTerms: string[] | null,
  allowedBranchNames: string[] | null
): ClientBalanceTerritoryOptions {
  const branches =
    allowedBranchNames === null
      ? opts.branches
      : allowedBranchNames.length === 0
        ? []
        : opts.branches.filter((b) => textMatchesTerritoryTerms(b, allowedBranchNames));

  return {
    regions: filterStringListByTerms(opts.regions, territoryTerms),
    zones: filterStringListByTerms(opts.zones, territoryTerms),
    cities: opts.cities,
    districts: opts.districts,
    neighborhoods: opts.neighborhoods,
    branches
  };
}

/** UI scope where + agent access where ni birlashtirish. */
export function mergeClientBalanceTerritoryWheres(
  base: Prisma.ClientWhereInput,
  agentWhere: Prisma.ClientWhereInput | null
): Prisma.ClientWhereInput {
  if (!agentWhere) return base;
  return { AND: [base, agentWhere] };
}
