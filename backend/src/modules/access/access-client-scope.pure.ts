import type { Prisma } from "@prisma/client";

function uniquePositiveIds(ids: number[]): number[] {
  return [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
}

function actorHasUnrestrictedDataScope(role: string): boolean {
  return role === "admin";
}

export type ClientAccessScopeInput = {
  userId: number | null;
  role: string;
  staff_dimension_bound?: boolean;
  bound_agent_ids?: number[];
  warehouse_ids?: number[];
  /** Filial → ombor (Task 3 resolve). */
  branch_warehouse_ids?: number[];
  /** Filial kodlari bog‘langan: bo‘sh `branch_warehouse_ids` = deny. */
  branch_dimension_bound?: boolean;
  /** Hudud sinonim kalitlari (region/city). */
  territory_region_keys?: string[];
  trade_direction_ids?: number[];
  cash_desk_ids?: number[];
};

function resolveStaffBoundAgentIds(actor: ClientAccessScopeInput): number[] | null {
  if (actor.role === "agent" && actor.userId != null && actor.userId > 0) {
    return [actor.userId];
  }
  if (actor.staff_dimension_bound) {
    return uniquePositiveIds(actor.bound_agent_ids ?? []);
  }
  return null;
}

function buildStaffClientPredicate(agentIds: number[]): Prisma.ClientWhereInput {
  return {
    OR: [
      { agent_id: { in: agentIds } },
      { agent_assignments: { some: { agent_id: { in: agentIds } } } }
    ]
  };
}

function buildTerritoryRegionPredicate(keys: string[]): Prisma.ClientWhereInput | null {
  const terms = [...new Set(keys.map((k) => k.trim()).filter((k) => k.length > 0))];
  if (terms.length === 0) return null;
  return {
    OR: terms.flatMap((key) => [
      { region: { equals: key, mode: "insensitive" as const } },
      { city: { equals: key, mode: "insensitive" as const } },
      { zone: { equals: key, mode: "insensitive" as const } }
    ])
  };
}

/**
 * Mijoz ko‘rinishi: har bir bog‘langan Dostup o‘lchami uchun predicate, ularning AND i.
 */
export function buildClientAccessScopeWhere(
  actor: ClientAccessScopeInput
): Prisma.ClientWhereInput | null {
  if (!actor.userId || actorHasUnrestrictedDataScope(actor.role)) {
    return null;
  }

  const and: Prisma.ClientWhereInput[] = [];

  const staffAgents = resolveStaffBoundAgentIds(actor);
  if (staffAgents !== null) {
    if (staffAgents.length === 0) {
      return { id: { in: [] } };
    }
    and.push(buildStaffClientPredicate(staffAgents));
  }

  const warehouses = uniquePositiveIds(actor.warehouse_ids ?? []);
  if (warehouses.length > 0) {
    and.push({ warehouse_id: { in: warehouses } });
  }

  // Filial o‘lchami alohida AND; bog‘langan, lekin ombor topilmasa — fail-closed (in: []).
  const branchWarehouses = uniquePositiveIds(actor.branch_warehouse_ids ?? []);
  if (actor.branch_dimension_bound || branchWarehouses.length > 0) {
    and.push({ warehouse_id: { in: branchWarehouses } });
  }

  const territory = buildTerritoryRegionPredicate(actor.territory_region_keys ?? []);
  if (territory) {
    and.push(territory);
  }

  const tradeDirections = uniquePositiveIds(actor.trade_direction_ids ?? []);
  if (tradeDirections.length > 0) {
    and.push({ agent: { is: { trade_direction_id: { in: tradeDirections } } } });
  }

  const cashDesks = uniquePositiveIds(actor.cash_desk_ids ?? []);
  if (cashDesks.length > 0) {
    // Kassa faqat mijozda bo‘lsa cheklaydi: kassasiz mijoz ko‘rinadi.
    and.push({ OR: [{ cash_desk_id: { in: cashDesks } }, { cash_desk_id: null }] });
  }

  if (and.length === 0) {
    return { id: { in: [] } };
  }
  return { AND: and };
}